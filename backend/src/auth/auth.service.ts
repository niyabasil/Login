import { Injectable } from '@nestjs/common';
import { pool } from '../db';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {

  constructor(private jwtService: JwtService) {}

  // REGISTER
  async register(body: any) {
    const { name, email, password } = body;
    const cleanPassword = password.trim();
    const hashedPassword = await bcrypt.hash(cleanPassword, 10);

    const result = await pool.query(
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING *',
      [name, email, hashedPassword]
    );

    return {
      success: true,
      message: 'User registered successfully',
    };
  }

  // LOGIN
  async login(body: any) {
    try {
      const { email, password } = body;

      const result = await pool.query(
        'SELECT * FROM users WHERE email = $1',
        [email]
      );

      const user = result.rows[0];

      if (!user) {
        return {
          success: false,
          message: 'User not found',
        };
      }

      const isMatch = await bcrypt.compare(
        String(password).trim(),
        String(user.password)
      );

      if (!isMatch) {
        return {
          success: false,
          message: 'Invalid credentials',
        };
      }

      const payload = { sub: user.id, email: user.email };

      const token = this.jwtService.sign(payload);

      return {
        success: true,
        message: 'Login successful',
        access_token: token,
      };
    } catch (error) {
      console.log('LOGIN ERROR:', error);

      return {
        success: false,
        message: 'Internal server error',
      };
    }
  }
}