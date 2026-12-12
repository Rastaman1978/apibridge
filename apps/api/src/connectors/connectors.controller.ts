import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { OpenMeteoConnector } from './adapters/open-meteo.connector';

@Controller('connectors')
export class ConnectorsController {
  constructor(private readonly openMeteo: OpenMeteoConnector) {}

  @Get('open-meteo')
  async openMeteoTest(@Query('lat') lat: string, @Query('lon') lon: string) {
    try {
      return await this.openMeteo.fetch({ lat, lon });
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }
}