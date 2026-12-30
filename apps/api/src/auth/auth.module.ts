import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeyGuard } from './api-key.guard';

@Module({
  providers: [PrismaService, ApiKeyGuard],
  exports: [PrismaService, ApiKeyGuard],
})
export class AuthModule {}
