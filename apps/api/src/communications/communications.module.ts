import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CaslModule } from '../casl/casl.module';
import { CommunicationDeliveriesController } from './communication-deliveries.controller';
import { CommunicationTemplatesController } from './communication-templates.controller';
import { CommunicationsService } from './communications.service';

@Module({
  imports: [PrismaModule, CaslModule],
  controllers: [CommunicationTemplatesController, CommunicationDeliveriesController],
  providers: [CommunicationsService],
  exports: [CommunicationsService],
})
export class CommunicationsModule {}
