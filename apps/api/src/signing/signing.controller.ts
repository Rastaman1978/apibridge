import { Controller, Get } from '@nestjs/common';
import { SigningService } from './signing.service';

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
}
