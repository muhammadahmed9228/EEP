
const service = require("./goalTemplate.service");

const getGoals = async (req, res) => {
  const result = await service.getGoals(
    req.query,
    req.user
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};

const getGoalById = async (req, res) => {
  const goal = await service.getGoalById(
    req.params.id,
    req.user
  );

  res.status(200).json({
    success: true,
    data: { goal },
  });
};

const createGoal = async (req, res) => {
  const goal = await service.createGoal(
    req.body,
    req.user
  );

  res.status(201).json({
    success: true,
    message: "Goal template created successfully",
    data: { goal },
  });
};

const updateGoal = async (req, res) => {
  const goal = await service.updateGoal(
    req.params.id,
    req.body,
    req.user
  );

  res.status(200).json({
    success: true,
    message: "Goal template updated successfully",
    data: { goal },
  });
};

const updateGoalStatus = async (req, res) => {
  const goal = await service.updateGoalStatus(
    req.params.id,
    req.body?.status,
    req.user
  );

  res.status(200).json({
    success: true,
    message: "Goal status updated successfully",
    data: { goal },
  });
};

const deleteGoal = async (req, res) => {
  const result = await service.deleteGoal(req.params.id, req.user);
  res.status(200).json({ success: true, message: "Goal template deleted", data: result });
};

module.exports = {
  deleteGoal,
  getGoals,
  getGoalById,
  createGoal,
  updateGoal,
  updateGoalStatus,
};
