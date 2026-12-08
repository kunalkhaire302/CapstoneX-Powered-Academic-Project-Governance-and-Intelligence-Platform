const riskCenterService = require('../services/riskCenterService');

const listCenter = async (req, res, next) => {
  try {
    res.json(await riskCenterService.listRiskCenter(req.user, req.query));
  } catch (error) { next(error); }
};

const getGroupDetail = async (req, res, next) => {
  try {
    res.json({ data: await riskCenterService.getGroupRiskDetail(req.user, req.params.groupId) });
  } catch (error) { next(error); }
};

const refreshAssessment = async (req, res, next) => {
  try {
    const result = await riskCenterService.assessProjectRisk(req.user, req.params.groupId, { force: Boolean(req.body?.force) });
    res.status(result.deduplicated ? 200 : 201).json({
      message: result.deduplicated
        ? 'Project context unchanged since last assessment.'
        : 'Risk assessment refreshed and persisted.',
      data: result.assessment,
      deduplicated: result.deduplicated,
    });
  } catch (error) { next(error); }
};

const createIntervention = async (req, res, next) => {
  try {
    const intervention = await riskCenterService.createIntervention(req.user, req.body);
    res.status(201).json({ message: 'Intervention plan recorded.', data: intervention });
  } catch (error) { next(error); }
};

const updateIntervention = async (req, res, next) => {
  try {
    const result = await riskCenterService.updateIntervention(req.user, req.params.id, req.body);
    res.json({ message: 'Intervention updated.', data: result.intervention, reassessment: result.reassessment });
  } catch (error) { next(error); }
};

module.exports = {
  listCenter,
  getGroupDetail,
  refreshAssessment,
  createIntervention,
  updateIntervention,
};
