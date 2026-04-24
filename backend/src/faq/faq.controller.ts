import { Controller, Post, Body, Get, Put, Delete, Param, UploadedFile, UseInterceptors, } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { FaqService } from './faq.service';
import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Controller('faq')
export class FaqController {
  constructor(private readonly faqService: FaqService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get()
  getFaq() {
    return this.faqService.getFaqs();
  }

  // Create Group
  @Post('group')
  createGroup(@Body() body: any) {
    return this.faqService.createGroup(body);
  }

  // Add FAQ
  @Post('add')
  addFaq(@Body() body: any) {
    return this.faqService.addFaq(body);
  }

  // Upload Media
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, callback) => {
          const uniqueName = Date.now() + '-' + file.originalname;
          callback(null, uniqueName);
        },
      }),
    }),
  )
  uploadFile(@UploadedFile() file: Express.Multer.File) {
    return {
      path: `/uploads/${file.filename}`,
    };
  }

  // Get FAQs
  @Get()
  getFaqs() {
    return this.faqService.getFaqs();
  }

  // Update FAQ
  @Put('update/:id')
  updateFaq(@Param('id') id: string, @Body() body: any) {
    return this.faqService.updateFaq(id, body);
  }

  // Delete FAQ
  @Delete('delete/:id')
  deleteFaq(@Param('id') id: string) {
    return this.faqService.deleteFaq(id);
  }
}
