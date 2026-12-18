import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Item } from './item.interface';

@Injectable()
export class ItemsService {
  private readonly items: Item[] = [];

  findAll(): Item[] {
    return [...this.items];
  }

  create(title: unknown): Item {
    if (typeof title !== 'string' || title.trim().length === 0) {
      throw new BadRequestException('Название фильма не может быть пустым');
    }

    const item: Item = { id: randomUUID(), title: title.trim() };
    this.items.push(item);
    return item;
  }
}
