import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationStatusDto } from './dto/update-reservation-status.dto';

@Injectable()
export class ReservationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, dto: CreateReservationDto) {
    const space = await this.prisma.space.findUnique({ where: { id: dto.spaceId } });
    if (!space || !space.status) {
      throw new NotFoundException('Espacio no encontrado o no disponible');
    }

    const overlapping = await this.prisma.reservation.findFirst({
      where: {
        spaceId: dto.spaceId,
        status: { not: 'CANCELLED' },
        OR: [
          { startTime: { lt: new Date(dto.endTime) }, endTime: { gt: new Date(dto.startTime) } },
        ],
      },
    });

    if (overlapping) {
      throw new ForbiddenException('El espacio ya está reservado en ese horario');
    }

    return this.prisma.reservation.create({
      data: {
        userId,
        spaceId: dto.spaceId,
        startTime: new Date(dto.startTime),
        endTime: new Date(dto.endTime),
        reason: dto.reason,
      },
      include: { user: true, space: true },
    });
  }

  findAll() {
    return this.prisma.reservation.findMany({
      include: { user: true, space: true },
      orderBy: { startTime: 'asc' },
    });
  }

  async findOne(id: number) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id },
      include: { user: true, space: true },
    });
    if (!reservation) throw new NotFoundException('Reservación no encontrada');
    return reservation;
  }

  async updateStatus(id: number, dto: UpdateReservationStatusDto) {
    await this.findOne(id);
    return this.prisma.reservation.update({
      where: { id },
      data: { status: dto.status },
      include: { user: true, space: true },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.reservation.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}