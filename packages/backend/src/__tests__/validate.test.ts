import { validate } from '../middleware/validate';
import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

describe('Validate Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = { body: {}, query: {}, params: {} };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockNext = jest.fn();
  });

  it('should pass validation for valid data', () => {
    const schema = z.object({
      body: z.object({
        name: z.string().min(1),
      }),
    });
    mockReq.body = { name: 'test' };

    validate(schema)(mockReq as Request, mockRes as Response, mockNext);
    expect(mockNext).toHaveBeenCalled();
  });

  it('should reject invalid data', () => {
    const schema = z.object({
      body: z.object({
        email: z.string().email(),
      }),
    });
    mockReq.body = { email: 'not-an-email' };

    validate(schema)(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Validation failed' })
    );
  });
});
