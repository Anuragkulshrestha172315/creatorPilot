import { body, param, query, type ValidationChain } from 'express-validator';
import { parseYouTubeChannelLink } from '../services/youtube.service.js';
import { validateTranscriptText } from '../utils/transcript.js';

export const channelLinkValidators: ValidationChain[] = [
  body('url')
    .isString()
    .withMessage('A YouTube channel link is required.')
    .bail()
    .trim()
    .isLength({ min: 1, max: 2048 })
    .withMessage('YouTube channel link must be between 1 and 2048 characters.')
    .bail()
    .custom((value: string) => parseYouTubeChannelLink(value) !== null)
    .withMessage('Use youtube.com/@handle or youtube.com/channel/UC…'),
];

export const videoListValidators: ValidationChain[] = [
  query('page')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Page must be an integer between 1 and 1000.')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be an integer between 1 and 50.')
    .toInt(),
  query('search')
    .optional()
    .isString()
    .withMessage('Search must be a string.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search must be 100 characters or fewer.'),
  query('sortBy')
    .optional()
    .isIn(['publishedAt', 'views', 'likes', 'comments', 'title'])
    .withMessage('Sort by must be publishedAt, views, likes, comments, or title.'),
  query('order')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Order must be asc or desc.'),
];

export const videoIdValidators: ValidationChain[] = [
  param('videoId')
    .isString()
    .matches(/^[A-Za-z0-9_-]{11}$/)
    .withMessage('Video ID is invalid.'),
];

export const transcriptValidators: ValidationChain[] = [
  body('format')
    .isIn(['text', 'srt'])
    .withMessage('Use plain text or an .srt file.'),
  body('text')
    .isString()
    .withMessage('Enter transcript text.')
    .bail()
    .custom((value: string) => {
      validateTranscriptText(value);
      return true;
    }),
];

export const commentListValidators: ValidationChain[] = [
  query('page')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Page must be an integer between 1 and 1000.')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be an integer between 1 and 50.')
    .toInt(),
  query('search')
    .optional()
    .isString()
    .withMessage('Search must be a string.')
    .bail()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Search must be 100 characters or fewer.'),
  query('sortBy')
    .optional()
    .isIn(['time', 'likes'])
    .withMessage('Sort by must be time or likes.'),
  query('order')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Order must be asc or desc.'),
];
