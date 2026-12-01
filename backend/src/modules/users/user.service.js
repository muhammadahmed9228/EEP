
const User = require("./user.model");

const findByEmail = async (email) => {
  return User.findOne({
    email: email.toLowerCase().trim(),
  });
};

const findById = async (id) => {
  return User.findById(id);
};

const toPublicUser = (user) => ({
  id: user._id.toString(),
  employeeId: user.employeeId || null,
  name: user.name,
  email: user.email,
  picture: user.picture,
  role: user.role,
  status: user.status,
});

module.exports = {
  findByEmail,
  findById,
  toPublicUser,
};
