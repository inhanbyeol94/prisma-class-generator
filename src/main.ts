#!/usr/bin/env node
import { generatorHandler } from '@prisma/generator-helper';
import { generateModel } from './model';
import { generateDto } from './dto';

generatorHandler({
    onManifest() {
        return {
            defaultOutput: './',
            prettyName: 'Prisma Class Generator',
        };
    },

    async onGenerate(options) {
        const type = options.generator.config.type;
        if (type === 'model') {
            await generateModel(options);
        } else if (type === 'dto') {
            await generateDto(options);
        } else {
            throw new Error('Prisma Class Generator: config.type 값이 없거나 유효하지 않습니다. "model" 또는 "dto"를 지정해주세요.');
        }
    },
});
