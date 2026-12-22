import { Injectable } from '@nestjs/common';
import { signPayload, verifyPayload } from './domain/signer';

export interface SignedEnvelope<T> {
  payload: T;
  signedAt: string;
  algorithm: 'ed25519';
  signature: string;
}

function readKey(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error('Falta la variable de entorno ' + name);
  }
  return Buffer.from(value, 'base64').toString('utf8');
}

@Injectable()
export class SigningService {
  private readonly privateKey = readKey('SIGNING_PRIVATE_KEY_B64');
  private readonly publicKey = readKey('SIGNING_PUBLIC_KEY_B64');

  sign<T>(payload: T): SignedEnvelope<T> {
    const signedAt = new Date().toISOString();
    return {
      payload,
      signedAt,
      algorithm: 'ed25519',
      signature: signPayload({ payload, signedAt }, this.privateKey),
    };
  }

  verify<T>(envelope: SignedEnvelope<T>): boolean {
    return verifyPayload(
      { payload: envelope.payload, signedAt: envelope.signedAt },
      envelope.signature,
      this.publicKey,
    );
  }

  getPublicKeyPem(): string {
    return this.publicKey;
  }
}
