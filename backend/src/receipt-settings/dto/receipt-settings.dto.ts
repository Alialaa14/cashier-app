import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class SaveReceiptSettingsDto {
  @IsString()
  @IsNotEmpty({ message: 'اسم المحل مطلوب' })
  @MaxLength(100)
  @Transform(trimString)
  shopName!: string;

  @IsString()
  @MaxLength(200)
  @Transform(trimString)
  address!: string;

  @IsString()
  @MaxLength(40)
  @Transform(trimString)
  phone!: string;

  @IsString()
  @MaxLength(12)
  @Transform(trimString)
  logoText!: string;

  @IsString()
  @MaxLength(200)
  @Transform(trimString)
  footer!: string;

  @IsString()
  @MaxLength(50)
  @Transform(trimString)
  taxNumber!: string;

  @IsBoolean()
  showAddress!: boolean;

  @IsBoolean()
  showPhone!: boolean;

  @IsBoolean()
  showTaxNumber!: boolean;

  @IsBoolean()
  showFooter!: boolean;

  @IsBoolean()
  showLogo!: boolean;

  @IsIn([58, 80])
  paperWidth!: 58 | 80;
}
