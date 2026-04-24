import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

import { User } from './entities/user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  // REGISTER
  async register(body: any) {
    const { first_name, last_name, email, password } = body;

    const existing = await this.userRepo.findOne({ where: { email } });

    if (existing) {
      throw new BadRequestException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(password.trim(), 10);

    const initials =
      first_name.charAt(0).toUpperCase() + last_name.charAt(0).toUpperCase();

    const user = this.userRepo.create({
      email,
      first_name,
      last_name,
      initials,
      password_hash: hashedPassword,
    });

    await this.userRepo.save(user);

    return {
      success: true,
      message: 'User registered successfully',
    };
  }

  // LOGIN
  async login(body: any) {
    const email = body?.email;
    const password = body?.password;

    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }

    const user = await this.userRepo.findOne({
      where: { email },
    });

    if (!user) {
      return {
        success: false,
        message: 'User not found',
      };
    }

    const isMatch = await bcrypt.compare(
      String(password).trim(),
      user.password_hash,
    );

    if (!isMatch) {
      return {
        success: false,
        message: 'Invalid credentials',
      };
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const token = this.jwtService.sign(payload);

    return {
      success: true,
      message: 'Login successful',
      access_token: token,
    };
  }
}
