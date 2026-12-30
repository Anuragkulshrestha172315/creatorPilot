import { body, type ValidationChain } from 'express-validator';

const emailValidator = (): ValidationChain =>
  body('email')
    .isString()
    .withMessage('Enter a valid email address.')
    .bail()
    .trim()
    .toLowerCase()
    .isEmail()
    .withMessage('Enter a valid email address.');

const singleUseTokenValidator = (): ValidationChain =>
  body('token')
    .isString()
    .withMessage('Token is required.')
    .bail()
    .isLength({ min: 64, max: 64 })
    .withMessage('Token is invalid.')
    .bail()
    .isHexadecimal()
    .withMessage('Token is invalid.');

export const newPasswordValidator = (): ValidationChain =>
  body('password')
    .isString()
    .withMessage('Password is required.')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be between 8 and 72 characters.')
    .bail()
    .custom((value: string) => Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('Password must be no more than 72 bytes.')
    .bail()
    .matches(/[A-Za-z]/)
    .withMessage('Password must contain at least one letter.')
    .bail()
    .matches(/[0-9]/)
    .withMessage('Password must contain at least one number.');

export const registerValidators: ValidationChain[] = [
  body('name')
    .isString()
    .withMessage('Name is required.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Name must be between 1 and 100 characters.'),
  emailValidator(),
  newPasswordValidator(),
];

export const loginValidators: ValidationChain[] = [
  emailValidator(),
  body('password')
    .isString()
    .withMessage('Password is required.')
    .bail()
    .isLength({ min: 1, max: 72 })
    .withMessage('Password is invalid.')
    .bail()
    .custom((value: string) => Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('Password is invalid.'),
];

export const emailValidators: ValidationChain[] = [emailValidator()];
export const tokenValidators: ValidationChain[] = [singleUseTokenValidator()];
export const resetPasswordValidators: ValidationChain[] = [
  singleUseTokenValidator(),
  newPasswordValidator(),
];
