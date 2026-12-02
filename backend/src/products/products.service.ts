import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Product } from '@prisma/client';
import { decimalToEgp, normalizeEgp } from '../common/money.js';
import { containsText, PrismaService } from '../prisma/index.js';
import type {
  CreateProductDto,
  ListProductsQueryDto,
  UpdateProductDto,
} from './dto/product.dto.js';

export interface ProductResponse {
  id: number;
  name: string;
  description: string | null;
  price: string;
  deletedAt: string | null;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedProducts {
  data: ProductResponse[];
  meta: PageMeta;
}

function toProductResponse(product: Product): ProductResponse {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    price: decimalToEgp(product.price),
    deletedAt: product.deletedAt ? product.deletedAt.toISOString() : null,
  };
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListProductsQueryDto): Promise<PaginatedProducts> {
    const page = Math.max(query.page ?? 1, 1);
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
    const needle = (query.search ?? '').trim();

    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(needle
        ? {
            OR: [
              { name: containsText(needle, this.prisma.provider) },
              { description: containsText(needle, this.prisma.provider) },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { id: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      data: items.map(toProductResponse),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: number): Promise<ProductResponse> {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!product) {
      throw new NotFoundException('Service not found');
    }
    return toProductResponse(product);
  }

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    const normalizedPrice = normalizeEgp(dto.price);
    const description = dto.description?.trim() || null;

    const product = await this.prisma.product.create({
      data: {
        name: dto.name,
        description,
        price: new Prisma.Decimal(normalizedPrice),
      },
    });

    return toProductResponse(product);
  }

  async update(id: number, dto: UpdateProductDto): Promise<ProductResponse> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Service not found');
    }

    const data: Prisma.ProductUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) {
      data.description = dto.description === null ? null : dto.description.trim() || null;
    }
    if (dto.price !== undefined) {
      data.price = new Prisma.Decimal(normalizeEgp(dto.price));
    }

    if (Object.keys(data).length === 0) {
      return toProductResponse(existing);
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data,
    });

    return toProductResponse(updated);
  }

  async remove(id: number): Promise<{ ok: true }> {
    const existing = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Service not found');
    }

    await this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return { ok: true };
  }
}
