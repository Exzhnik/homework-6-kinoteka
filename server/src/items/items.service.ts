import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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

    const item: Item = {
      id: randomUUID(),
      title: title.trim(),
      favorite: false,
    };
    this.items.push(item);
    return item;
  }

  toggleFavorite(id: string): Item {
    const item = this.items.find((entry) => entry.id === id);
    if (!item) {
      throw new NotFoundException('Фильм не найден');
    }

    item.favorite = !item.favorite;
    return item;
  }
}
