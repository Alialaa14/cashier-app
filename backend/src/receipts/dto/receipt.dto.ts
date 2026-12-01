import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const EGP_AMOUNT_REGEX = /^\d+(\.\d{1,2})?$/;
const ISO_DAY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class CreateReceiptItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId!: number;

  @Type(() => Number)
  @IsInt()
  qty!: number;
}

export class CreateReceiptDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReceiptItemDto)
  items!: CreateReceiptItemDto[];

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  discount?: string;

  @IsIn(['cash', 'card'], {
    message: 'Payment method must be cash or card',
  })
  paymentMethod!: 'cash' | 'card';

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  amountReceived?: string;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(100)
  @Transform(trimString)
  customerName?: string | null;
}

export class UpdateReceiptDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReceiptItemDto)
  items?: CreateReceiptItemDto[];

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  discount?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['cash', 'card'], {
    message: 'Payment method must be cash or card',
  })
  paymentMethod?: 'cash' | 'card';

  @ValidateIf((_, value) => value !== undefined && value !== null && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  amountReceived?: string | null;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(100)
  @Transform(trimString)
  customerName?: string | null;
}

export class ListReceiptsQueryDto {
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

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(ISO_DAY_REGEX, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(ISO_DAY_REGEX, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}

export class AddCartItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId!: number;

  @ValidateIf((_, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  qty?: number;
}

export class UpdateCartDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateReceiptItemDto)
  items?: CreateReceiptItemDto[];

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  discount?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['cash', 'card'], {
    message: 'Payment method must be cash or card',
  })
  paymentMethod?: 'cash' | 'card';

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  amountReceived?: string | null;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(100)
  @Transform(trimString)
  customerName?: string | null;
}
