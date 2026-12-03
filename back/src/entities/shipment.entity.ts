import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { DATETIME_TYPE } from './column-types';

export const PACKAGE_SIZES = ['envelope', 'XXS', 'XS', 'S', 'M', 'L'] as const;
export type PackageSize = (typeof PACKAGE_SIZES)[number];

export const SHIPMENT_STATUSES = [
  'registered',
  'in_transit',
  'arrived',
  'delivered',
  'cancelled',
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'paid', 'cod', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

@Entity('shipments')
export class Shipment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'tracking_code', type: 'varchar', length: 50, unique: true })
  trackingCode: string;

  @Column({ name: 'sender_id', type: 'varchar', length: 36, nullable: true })
  senderId: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'sender_id' })
  sender: User | null;

  @Column({ name: 'sender_name', type: 'varchar', length: 255 })
  senderName: string;

  @Column({ name: 'sender_dni', type: 'varchar', length: 8, nullable: true })
  senderDni: string | null;

  @Column({ name: 'sender_phone', type: 'varchar', length: 15 })
  senderPhone: string;

  @Column({ name: 'sender_email', type: 'varchar', length: 255, nullable: true })
  senderEmail: string | null;

  @Column({ name: 'origin_address', type: 'text' })
  originAddress: string;

  @Column({ name: 'recipient_name', type: 'varchar', length: 255 })
  recipientName: string;

  @Column({ name: 'recipient_phone', type: 'varchar', length: 15 })
  recipientPhone: string;

  @Column({ name: 'destination_city', type: 'varchar', length: 100 })
  destinationCity: string;

  @Column({ name: 'destination_address', type: 'text', nullable: true })
  destinationAddress: string | null;

  @Column({ name: 'package_size', type: 'varchar', length: 10 })
  packageSize: string;

  @Column({ name: 'package_weight', type: 'decimal', precision: 10, scale: 2 })
  packageWeight: number;

  @Column({ name: 'package_description', type: 'text', nullable: true })
  packageDescription: string | null;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;

  @Column({ type: 'varchar', length: 20, default: 'registered' })
  status: string;

  @Column({ name: 'current_location', type: 'varchar', length: 255, nullable: true })
  currentLocation: string | null;

  @Column({ name: 'eta_date', type: 'date', nullable: true })
  etaDate: Date | null;

  @Column({ name: 'payment_status', type: 'varchar', length: 20, default: 'cod' })
  paymentStatus: string;

  @Column({ name: 'payment_method', type: 'varchar', length: 50, nullable: true })
  paymentMethod: string | null;

  @Column({ name: 'payment_reference', type: 'varchar', length: 100, nullable: true })
  paymentReference: string | null;

  @Column({ name: 'payment_date', type: DATETIME_TYPE, nullable: true })
  paymentDate: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ name: 'delivered_at', type: DATETIME_TYPE, nullable: true })
  deliveredAt: Date | null;
}
