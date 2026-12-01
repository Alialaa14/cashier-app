import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const EGP_PRICE_REGEX = /^\d+(\.\d{1,2})?$/;

export class CreateProductDto {
  @IsString()
  @IsNotEmpty({ message: 'اسم الخدمة مطلوب' })
  @MaxLength(100, { message: 'الاسم يجب ألا يتجاوز 100 حرف' })
  @Transform(trimString)
  name!: string;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(500, { message: 'الوصف طويل جداً' })
  @Transform(trimString)
  description?: string | null;

  @IsString()
  @Transform(trimString)
  @Matches(EGP_PRICE_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  price!: string;
}

export class UpdateProductDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty({ message: 'اسم الخدمة مطلوب' })
  @MaxLength(100, { message: 'الاسم يجب ألا يتجاوز 100 حرف' })
  @Transform(trimString)
  name?: string;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(500, { message: 'الوصف طويل جداً' })
  @Transform(trimString)
  description?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Transform(trimString)
  @Matches(EGP_PRICE_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  price?: string;
}

export class ListProductsQueryDto {
  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Transform(trimString)
  search?: string;
}
