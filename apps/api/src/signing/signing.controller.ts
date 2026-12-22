import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
} from '@nestjs/common';
import { SignedEnvelope, SigningService } from './signing.service';

function isEnvelope(body: unknown): body is SignedEnvelope<unknown> {
  if (typeof body !== 'object' || body === null) return false;
  const b = body as Record<string, unknown>;
  return (
    'payload' in b &&
    typeof b.signedAt === 'string' &&
    b.algorithm === 'ed25519' &&
    typeof b.signature === 'string'
  );
}

@Controller('signing')
export class SigningController {
  constructor(private readonly signing: SigningService) {}

  // La clave pública es segura de exponer: sirve para verificar, no para firmar.
  @Get('public-key')
  publicKey() {
    return {
      algorithm: 'ed25519',
      publicKeyPem: this.signing.getPublicKeyPem(),
    };
  }

  @Post('verify')
  @HttpCode(200)
  verify(@Body() body: unknown) {
    if (!isEnvelope(body)) {
      throw new BadRequestException(
        'Formato inválido: se esperan payload, signedAt, algorithm y signature',
      );
    }
    return { valid: this.signing.verify(body) };
  }
}
