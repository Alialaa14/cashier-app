import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const EGP_AMOUNT_REGEX = /^\d+(\.\d{1,2})?$/;
const ISO_DAY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class CreateExpenseDto {
  @IsString()
  @IsNotEmpty({ message: 'عنوان المصروف مطلوب' })
  @MaxLength(100)
  @Transform(trimString)
  title!: string;

  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  amount!: string;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(500)
  @Transform(trimString)
  note?: string | null;

  @IsDateString({}, { message: 'التاريخ مطلوب' })
  spentAt!: string;
}

export class UpdateExpenseDto {
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty({ message: 'عنوان المصروف مطلوب' })
  @MaxLength(100)
  @Transform(trimString)
  title?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'Enter an amount in Egyptian pounds with up to 2 decimals',
  })
  amount?: string;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(500)
  @Transform(trimString)
  note?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsDateString({}, { message: 'التاريخ غير صالح' })
  spentAt?: string;
}

export class ListExpensesQueryDto {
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

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'minAmount must be a valid EGP amount',
  })
  minAmount?: string;

  @ValidateIf((_, value) => value !== undefined && value !== '')
  @IsString()
  @Transform(trimString)
  @Matches(EGP_AMOUNT_REGEX, {
    message: 'maxAmount must be a valid EGP amount',
  })
  maxAmount?: string;
}
