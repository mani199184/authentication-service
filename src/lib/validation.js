const Joi = require('joi');

const username = Joi.string().alphanum().min(3).max(30).required();

// Password rules: min 8, at least one upper, lower, number, special
const password = Joi.string()
  .min(8)
  .max(128)
  .pattern(new RegExp('(?=.*[a-z])'))
  .pattern(new RegExp('(?=.*[A-Z])'))
  .pattern(new RegExp('(?=.*[0-9])'))
  .pattern(new RegExp('(?=.*[!@#$%^&*])'))
  .required()
  .messages({ 'string.pattern.base': 'password does not meet complexity requirements' });

const createUserSchema = Joi.object({ username, password });
const authSchema = Joi.object({ username, password });

module.exports = { createUserSchema, authSchema };
