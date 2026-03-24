export class GeneratorUtil {
  static type = {
    String: 'string',
    Int: 'number',
    Boolean: 'boolean',
    DateTime: 'Date',
    Decimal: 'Prisma.Decimal',
    Float: 'number',
    BigInt: 'bigint',
  };

  static swaggerType = {
    String: 'String',
    Int: 'Number',
    Boolean: 'Boolean',
    DateTime: 'Date',
    Decimal: 'String',
    Float: 'Number',
    BigInt: 'String',
  };

  private static getEnum(type: string) {
    return `$Enums.${type}`;
  }

  static getType(
    type: string,
    isRequired: boolean,
    isArray: boolean,
    isEnum: boolean
  ) {
    const t = !isEnum
      ? ((this.type as any)[type] as string)
      : this.getEnum(type);
    return `${t}${!isRequired ? ' | null' : ''}${isArray ? '[]' : ''}`;
  }

  static getDtoType(type: string, isArray: boolean, isEnum: boolean) {
    const t = !isEnum
      ? ((this.type as any)[type] as string)
      : this.getEnum(type);
    return `${t}${isArray ? '[]' : ''}`;
  }

  static getProperty(name: string, type: string) {
    return `${name}!: ${type};`;
  }

  static getSwaggerPropertyOption(
    type: string,
    isEnum: boolean,
    isArray: boolean,
    isRequired: boolean,
    isDecimal: boolean
  ) {
    const options = {
      ...(isEnum
        ? { enum: `$Enums.${type.replaceAll('[]', '')}` }
        : { type: (this.swaggerType as any)[type] as string }),
      ...(isArray ? { isArray } : {}),
      ...(isRequired ? {} : { nullable: true }),
      ...(isDecimal ? { example: '0' } : {}),
    };
    return JSON.stringify(options, null)
      .replaceAll(':', ': ')
      .replaceAll('"', '')
      .replaceAll(',', ', ')
      .replaceAll('{', '{ ')
      .replaceAll('}', ' }')
      .replaceAll('example: 0', `example: '0'`);
  }

  static pascalToKebab(str: string): string {
    return str
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2') // 소문자/숫자 + 대문자 사이에 -
      .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2') // 연속된 대문자 처리
      .toLowerCase();
  }

  static groupByFrom(
    items: { name: string; from: string }[]
  ): Record<string, string[]> {
    const grouped = items.reduce((acc, { name, from }) => {
      if (!acc[from]) acc[from] = new Set<string>();
      acc[from].add(name);
      return acc;
    }, {} as Record<string, Set<string>>);

    return Object.fromEntries(
      Object.entries(grouped).map(([k, v]) => [k, [...v]])
    );
  }
}
