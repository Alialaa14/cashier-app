import { Transform } from 'class-transformer';
import { IsString, Matches, ValidateIf } from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const ISO_DAY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export class IncomeReportQueryDto {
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
