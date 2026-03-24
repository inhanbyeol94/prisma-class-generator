import { GeneratorOptions } from '@prisma/generator-helper';
import { GeneratorUtil } from './util';
import fs from 'node:fs';
import path from 'path';

export const generateDto = async (options: GeneratorOptions) => {
    const endpoint = options.generator.output?.value;
        if (!endpoint) throw new Error('생성 디렉터리(output)가 설정되지 않았습니다.');
        const generatedFiles: string[] = [];

        fs.rmSync(endpoint, { recursive: true, force: true });
        fs.mkdirSync(endpoint, { recursive: true });

        const models = options.dmmf.datamodel.models;
        const util = GeneratorUtil;
        const config = options.generator.config;

        const decorators = {
            isBooleanName: config.isBooleanName ? String(config.isBooleanName) : undefined,
            isBooleanPath: config.isBooleanPath ? String(config.isBooleanPath) : undefined,
            isBigIntName: config.isBigIntName ? String(config.isBigIntName) : undefined,
            isBigIntPath: config.isBigIntPath ? String(config.isBigIntPath) : undefined,
            bigIntTransformName: config.bigIntTransformName ? String(config.bigIntTransformName) : undefined,
            bigIntTransformPath: config.bigIntTransformPath ? String(config.bigIntTransformPath) : undefined,
            isDecimalName: config.isDecimalName ? String(config.isDecimalName) : undefined,
            isDecimalPath: config.isDecimalPath ? String(config.isDecimalPath) : undefined,
            decimalTransformName: config.decimalTransformName ? String(config.decimalTransformName) : undefined,
            decimalTransformPath: config.decimalTransformPath ? String(config.decimalTransformPath) : undefined,
        };
        const prismaClientPath = String(config.prismaClientPath || '../../database/prisma/client');
        
        const classPrefix = config.classPrefix ? String(config.classPrefix) : '';
        const classSuffix = config.classSuffix !== undefined ? String(config.classSuffix) : 'Dto';
        const filePrefix = config.filePrefix ? String(config.filePrefix) : '';
        const fileSuffix = config.fileSuffix !== undefined ? String(config.fileSuffix) : '.dto.ts';

        for (const model of models) {
            const fileName = `${filePrefix}${util.pascalToKebab(model.name)}${fileSuffix}`;
            const desc = model.documentation || '-';
            if (!desc) throw new Error(`${model.name} 모델의 주석 누락으로 dto 생성에 실패하였습니다.`);

            const className = `${classPrefix}${model.name}${classSuffix}`;
            const imports: string[] = [];
            const prismaItems: string[] = [];
            const validatorItems: { name: string; from: string }[] = [];
            const transformItems: { name: string; from: string }[] = [];
            const fields = model.fields
                .filter(f => f.kind === 'enum' || f.kind === 'scalar')
                .map(f => {
                    const name = f.name;
                    const desc = f.documentation || '-';
                    if (!desc) throw new Error(`${f.name} 모델의 ${name} 필드 주석 누락으로 dto 생성에 실패하였습니다`);
                    const isEnum = f.kind === 'enum';
                    const isRequired = f.isRequired;
                    const isArray = f.isList;
                    const isDecimal = f.type === 'Decimal';

                    const type = util.getDtoType(f.type, isArray, isEnum);
                    const property = util.getProperty(name, type);

                    const items: string[] = [];

                    function enumDesc(type: string) {
                        const prismaEnum = options.dmmf.datamodel.enums.find(e => e.name === type);
                        if (!prismaEnum) return '';
                        const items = prismaEnum.values
                            .map(e => {
                                const name = e.name;
                                const desc = ((e as any)['documentation'] as string) || '-';
                                if (!desc) throw new Error(`${type} 열거형의 ${e.name} 값의 주석 누락으로 dto 생성에 실패하였습니다.`);
                                return `${name}: ${desc}`;
                            })
                            .join(', ');

                        return ` (${items})`;
                    }

                    const validatorDecorators: {
                        name: string;
                        decorator: string;
                        from: string;
                    }[] = [];
                    const transformerDecorators: {
                        name: string;
                        decorator: string;
                        from: string;
                    }[] = [];

                    switch (f.type) {
                        case 'String': {
                            // 검증
                            if (isRequired) {
                                validatorDecorators.push({
                                    name: 'IsNotEmpty',
                                    decorator: `IsNotEmpty(${isArray ? '{ each: true }' : ''})`,
                                    from: 'class-validator',
                                });
                            }
                            validatorDecorators.push({
                                name: 'IsString',
                                decorator: `IsString(${isArray ? '{ each: true }' : ''})`,
                                from: 'class-validator',
                            });

                            // 형변환
                            transformerDecorators.push({
                                name: 'Type',
                                decorator: `Type(() => String)`,
                                from: 'class-transformer',
                            });
                            break;
                        }
                        case 'Int': {
                            // 검증
                            validatorDecorators.push({
                                name: 'IsInt',
                                decorator: `IsInt(${isArray ? '{ each: true }' : ''})`,
                                from: 'class-validator',
                            });

                            // 형변환
                            transformerDecorators.push({
                                name: 'Type',
                                decorator: `Type(() => Number)`,
                                from: 'class-transformer',
                            });
                            break;
                        }
                        case 'BigInt': {
                            if (!decorators.bigIntTransformName || !decorators.bigIntTransformPath || !decorators.isBigIntName || !decorators.isBigIntPath) {
                                throw new Error(`${model.name} 모델에서 BigInt 타입을 사용 중입니다. 제너레이터 설정에 isBigIntName, isBigIntPath, bigIntTransformName, bigIntTransformPath를 모두 명시해주세요.`);
                            }
                            transformerDecorators.push({
                                name: decorators.bigIntTransformName,
                                decorator: `${decorators.bigIntTransformName}()`,
                                from: decorators.bigIntTransformPath,
                            });

                            validatorDecorators.push({
                                name: decorators.isBigIntName,
                                decorator: `${decorators.isBigIntName}()`,
                                from: decorators.isBigIntPath,
                            });

                            break;
                        }
                        case 'Boolean': {
                            if (!decorators.isBooleanName || !decorators.isBooleanPath) {
                                throw new Error(`${model.name} 모델에서 Boolean 타입을 사용 중입니다. 제너레이터 설정에 isBooleanName, isBooleanPath를 명시해주세요.`);
                            }
                            // 검증
                            validatorDecorators.push({
                                name: decorators.isBooleanName,
                                decorator: `${decorators.isBooleanName}(${isArray ? '{ each: true }' : ''})`,
                                from: decorators.isBooleanPath,
                            });
                            break;
                        }
                        case 'DateTime': {
                            // 검증
                            validatorDecorators.push({
                                name: 'IsDate',
                                decorator: `IsDate(${isArray ? '{ each: true }' : ''})`,
                                from: 'class-validator',
                            });

                            // 형변환
                            transformerDecorators.push({
                                name: 'Type',
                                decorator: `Type(() => Date)`,
                                from: 'class-transformer',
                            });
                            break;
                        }
                        case 'Decimal': {
                            if (!decorators.isDecimalName || !decorators.isDecimalPath || !decorators.decimalTransformName || !decorators.decimalTransformPath) {
                                throw new Error(`${model.name} 모델에서 Decimal 타입을 사용 중입니다. 제너레이터 설정에 isDecimalName, isDecimalPath, decimalTransformName, decimalTransformPath를 모두 명시해주세요.`);
                            }
                            validatorDecorators.push({
                                name: decorators.isDecimalName,
                                decorator: `${decorators.isDecimalName}(${isArray ? '{ each: true }' : ''})`,
                                from: decorators.isDecimalPath,
                            });

                            transformerDecorators.push({
                                name: decorators.decimalTransformName,
                                decorator: `${decorators.decimalTransformName}()`,
                                from: decorators.decimalTransformPath,
                            });
                            break;
                        }
                        case 'Float': {
                            validatorDecorators.push({
                                name: 'IsNumber',
                                decorator: `IsNumber(${isArray ? '{ each: true }' : ''})`,
                                from: 'class-validator',
                            });

                            // 형변환
                            transformerDecorators.push({
                                name: 'Type',
                                decorator: `Type(() => Number)`,
                                from: 'class-transformer',
                            });
                            break;
                        }
                        default: {
                            if (isEnum) {
                                validatorDecorators.push({
                                    name: 'IsEnum',
                                    decorator: `IsEnum($Enums.${f.type}${isArray ? ', { each: true }' : ''})`,
                                    from: 'class-validator',
                                });

                                transformerDecorators.push({
                                    name: 'Type',
                                    decorator: `Type(() => String)`,
                                    from: 'class-transformer',
                                });
                            }
                            break;
                        }
                    }

                    if (isArray) {
                        validatorDecorators.push({
                            name: 'IsArray',
                            decorator: 'IsArray()',
                            from: 'class-validator',
                        });

                        transformerDecorators.push({
                            name: 'Transform',
                            decorator: `Transform(({ value }): unknown => (value instanceof Array ? value : [value]))`,
                            from: 'class-transformer',
                        });
                    }

                    // 주석 추가
                    items.push(`  /** ${desc}${enumDesc(f.type)} */`);

                    // 스웨거 데코레이터 추가
                    items.push(`  @ApiProperty(${util.getSwaggerPropertyOption(f.type, isEnum, isArray, isRequired, isDecimal)})`);

                    // 형변환 데코레이터 추가
                    transformerDecorators.forEach(d => {
                        items.push(`  @${d.decorator}`);
                    });

                    // 검증 데코레이터 추가
                    validatorDecorators.forEach(d => {
                        items.push(`  @${d.decorator}`);
                    });

                    // 속성 추가
                    items.push(`  ${property}`);
                    // 공백 추가
                    items.push('');

                    validatorItems.push(...validatorDecorators);
                    transformItems.push(...transformerDecorators);

                    return items.join('\n');
                });

            imports.push(`import { ApiProperty } from '@nestjs/swagger';`);

            const isEnumInclude = !!model.fields.find(f => f.kind === 'enum');
            if (isEnumInclude) prismaItems.push('$Enums');

            const isDecimalInclude = !!model.fields.find(f => f.type === 'Decimal');
            if (isDecimalInclude) prismaItems.push('Prisma');

            if (prismaItems.length) imports.push(`import { ${prismaItems.join(', ')} } from '${prismaClientPath}';`);

            const importValidator = util.groupByFrom(validatorItems);
            // fix the bug from my inspection: the original code had `transformItems.push(...transformItems)` which was wrong, I will fix it above.
            const importTransform = util.groupByFrom(transformItems);

            Object.keys(importValidator).forEach(key => {
                imports.push(`import { ${importValidator[key]?.join(', ')} } from '${key}';`);
            });

            Object.keys(importTransform).forEach(key => {
                imports.push(`import { ${importTransform[key]?.join(', ')} } from '${key}';`);
            });

            fs.writeFileSync(
                path.join(endpoint, fileName),
                `${imports.join('\n')}

// ${desc}
export class ${className} {
${fields.join('\n')}}
`,
            );
            generatedFiles.push(fileName.replaceAll('.ts', ''));
        }
};
