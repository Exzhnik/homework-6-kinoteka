import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Item } from './item.interface';
import { ItemsService } from './items.service';

@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  findAll(): Item[] {
    return this.itemsService.findAll();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() body: unknown): Item {
    const title =
      typeof body === 'object' && body !== null && !Array.isArray(body)
        ? (body as { title?: unknown }).title
        : undefined;

    return this.itemsService.create(title);
  }

  @Patch(':id/favorite')
  toggleFavorite(@Param('id') id: string): Item {
    return this.itemsService.toggleFavorite(id);
  }
}
