const { AsyncLocalStorage } = require('node:async_hooks');
const { randomBytes, randomUUID, timingSafeEqual, createHash } = require('node:crypto');
const axios = require('axios');
const { Registry, Histogram, collectDefaultMetrics } = require('prom-client');
const logger = require('../utils/logger');

const registry = new Registry();
collectDefaultMetrics({register:registry,prefix:'capstonex_'});
const latency = new Histogram({name:'capstonex_http_duration_seconds',help:'HTTP handler duration',registers:[registry],
  labelNames:['method','status','route'],buckets:[.01,.05,.1,.25,.5,1,2,5,15,30]});
const calls = new AsyncLocalStorage();
const id = size=>randomBytes(size).toString('hex');
function requestTrace(req,res,next) {
  const match=/^00-([a-f0-9]{32})-([a-f0-9]{16})-([0-9a-f]{2})$/.exec(req.get('traceparent') || '');
  const valid=match && !/^0+$/.test(match[1]) && !/^0+$/.test(match[2]);
  const traceId=valid?match[1]:id(16), spanId=id(8);
  const started=performance.now();
  req.id=randomUUID();
  res.set('traceparent',`00-${traceId}-${spanId}-01`);
  res.on('finish',()=>{
    const duration=(performance.now()-started)/1000;
    const route=req.route?.path ? (req.baseUrl || '')+req.route.path : 'unmatched';
    latency.observe({method:req.method,status:String(res.statusCode),route},duration);
    logger.info('http.request',{trace_id:traceId,span_id:spanId,parent_span_id:valid?match[2]:null,
      request_id:req.id,method:req.method,route,status:res.statusCode,duration_ms:Math.round(duration*1000)});
  });
  calls.run({traceId,spanId},next);
}
axios.interceptors.request.use(config=>{
  if (![process.env.AI_SERVICE_URL,process.env.AI_MODEL_SERVICE_URL,'http://localhost:8000'].some(base=>base && config.url?.startsWith(base.replace(/\/$/,'')+'/'))) return config;
  const context=calls.getStore();
  config.headers.set('traceparent',`00-${context?.traceId || id(16)}-${context?.spanId || id(8)}-01`);
  return config;
});
async function metrics(req,res,next) {
  try {
    const token=process.env.METRICS_TOKEN;
    const digest=s=>createHash('sha256').update(s).digest();
    if(!token || !timingSafeEqual(digest(req.get('authorization')||''),digest('Bearer '+token))) return res.sendStatus(404);
    res.set('Content-Type',registry.contentType).send(await registry.metrics());
  } catch(error){next(error);}
}
module.exports={requestTrace,metrics};
