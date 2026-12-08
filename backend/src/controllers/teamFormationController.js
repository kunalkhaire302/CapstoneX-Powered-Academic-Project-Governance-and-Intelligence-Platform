const service = require('../services/teamFormationService');

const overview = async (req, res, next) => {
  try {
    res.json({ data: await service.getOverview ? await service.getOverview(req.user) : await service.getFormationOverview(req.user) });
  } catch (error) { next(error); }
};

const roster = async (req, res, next) => {
  try {
    res.json(await service.listEligibleRoster(req.user, req.query));
  } catch (error) { next(error); }
};

const createDraft = async (req, res, next) => {
  try {
    const draft = await service.generateFormationDraft(req.user, req.body);
    res.status(201).json({ data: draft });
  } catch (error) { next(error); }
};

const listDrafts = async (req, res, next) => {
  try {
    res.json({ data: await service.listDrafts(req.user) });
  } catch (error) { next(error); }
};

const getDraft = async (req, res, next) => {
  try {
    res.json({ data: await service.getDraft(req.user, req.params.id) });
  } catch (error) { next(error); }
};

const updateDraft = async (req, res, next) => {
  try {
    res.json({ data: await service.updateFormationDraft(req.user, req.params.id, req.body) });
  } catch (error) { next(error); }
};

const finalizeDraft = async (req, res, next) => {
  try {
    const out = await service.finalizeFormationDraft(req.user, req.params.id, req.body || {});
    res.status(out.deduplicated ? 200 : 201).json({
      message: out.deduplicated
        ? 'Returned previously finalized allocation for this idempotency key.'
        : `${out.groups.length} group(s) finalized and persisted cleanly.`,
      data: out.draft,
      groups: out.groups,
      deduplicated: out.deduplicated,
    });
  } catch (error) { next(error); }
};

const exportDraft = async (req, res, next) => {
  try {
    const csv = await service.exportFormationDraftCsv(req.user, req.params.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="capstonex-team-plan-${String(req.params.id).slice(0, 8)}.csv"`);
    res.send(csv);
  } catch (error) { next(error); }
};

module.exports = {
  overview,
  roster,
  createDraft,
  listDrafts,
  getDraft,
  updateDraft,
  finalizeDraft,
  exportDraft,
};
