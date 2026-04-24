import { Entity, Column, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Faq } from './faq.entity';

@Entity('faq_groups')
export class FaqGroup {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  title!: string;

  @OneToMany(() => Faq, (faq) => faq.group)
  faqs!: Faq[];
}
