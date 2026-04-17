import { Test, TestingModule } from '@nestjs/testing';
import { RotaController } from './rota.controller';

describe('RotaController', () => {
  let controller: RotaController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RotaController],
    }).compile();

    controller = module.get<RotaController>(RotaController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
