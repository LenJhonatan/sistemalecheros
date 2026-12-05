import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AjustesModule } from './ajustes/ajustes';
import { AuthModule } from './auth/auth';
import { ClientesModule } from './clientes/clientes';
import { InterceptorAuditoria } from './common/auditoria';
import { GuardiaAutenticacion } from './common/seguridad';
import { ConductorModule } from './conductor/conductor';
import { FinanzasModule } from './finanzas/finanzas';
import { GerenteModule } from './gerente/gerente';
import { PortalModule } from './portal/portal';
import { PrismaModule } from './prisma/prisma.service';
import { ProduccionModule } from './produccion/produccion';
import { ProveedoresModule } from './proveedores/proveedores';
import { RecibosModule } from './recibos/recibos';
import { ReportesModule } from './reportes/reportes';
import { VehiculosModule } from './vehiculos/vehiculos';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret || secret.length < 32) throw new Error('JWT_SECRET debe tener al menos 32 caracteres');
        return { secret, signOptions: { algorithm: 'HS256', issuer: 'camweb' }, verifyOptions: { algorithms: ['HS256'], issuer: 'camweb' } };
      },
    }),
    PrismaModule,
    AuthModule,
    GerenteModule,
    VehiculosModule,
    ClientesModule,
    ProduccionModule,
    FinanzasModule,
    ProveedoresModule,
    RecibosModule,
    ReportesModule,
    AjustesModule,
    ConductorModule,
    PortalModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: GuardiaAutenticacion },
    { provide: APP_INTERCEPTOR, useClass: InterceptorAuditoria },
  ],
})
export class AppModule {}
