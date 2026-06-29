import { authenticate, optionalAuth } from '../middleware/auth';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

jest.mock('jsonwebtoken');

describe('Auth Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = { headers: {} };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockNext = jest.fn();
  });

  it('should reject requests without authorization header', () => {
    authenticate(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Authentication required' });
  });

  it('should reject requests with invalid token format', () => {
    mockReq.headers!.authorization = 'Invalid';
    authenticate(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
  });

  it('should reject requests with invalid token', () => {
    mockReq.headers!.authorization = 'Bearer invalid-token';
    (jwt.verify as jest.Mock).mockImplementation(() => { throw new Error('Invalid token'); });
    authenticate(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
  });

  it('should accept requests with valid token', () => {
    mockReq.headers!.authorization = 'Bearer valid-token';
    (jwt.verify as jest.Mock).mockReturnValue({ userId: '123', email: 'test@test.com' });
    authenticate(mockReq as Request, mockRes as Response, mockNext);
    expect(mockNext).toHaveBeenCalled();
    expect(mockReq.user).toEqual({ userId: '123', email: 'test@test.com' });
  });

  it('optionalAuth should not reject when no token', () => {
    optionalAuth(mockReq as Request, mockRes as Response, mockNext);
    expect(mockNext).toHaveBeenCalled();
  });
});
