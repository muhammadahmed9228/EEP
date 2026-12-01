
const service = require("./goalPlan.service");

const submitPlan = async (req, res) => {
  const plan = await service.submitPlan(
    req.body,
    req.user
  );

  res.status(201).json({
    success: true,
    message: "Goal plan submitted for approval",
    data: { plan },
  });
};

const getMyPlans = async (req, res) => {
  const result = await service.getMyPlans(
    req.query,
    req.user
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};

const getAllPlans = async (req, res) => {
  const result = await service.getAllPlans(req.query);

  res.status(200).json({
    success: true,
    data: result,
  });
};

const getPlanById = async (req, res) => {
  const plan = await service.getPlanById(
    req.params.id,
    req.user
  );

  res.status(200).json({
    success: true,
    data: { plan },
  });
};

const reviewPlan = async (req, res) => {
  const plan = await service.reviewPlan(
    req.params.id,
    req.body,
    req.user
  );

  res.status(200).json({
    success: true,
    message: `Goal plan ${plan.status}`,
    data: { plan },
  });
};

const updateProgress = async (req, res) => {
  const plan = await service.updateProgress(
    req.params.id,
    req.body,
    req.user
  );

  res.status(200).json({
    success: true,
    message: "Goal progress updated",
    data: { plan },
  });
};

module.exports = {
  submitPlan,
  getMyPlans,
  getAllPlans,
  getPlanById,
  reviewPlan,
  updateProgress,
};
