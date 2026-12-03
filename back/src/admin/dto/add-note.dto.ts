import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class AddNoteDto {
  @ApiProperty({ example: 'Cliente pidió entregar por la tarde.' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  note: string;
}
