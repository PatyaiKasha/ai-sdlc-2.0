import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateAgainstSchema(data, schema, instancePath = '$', errors = []) {
  if (schema.const !== undefined && data !== schema.const) {
    errors.push(`${instancePath}: expected constant value ${JSON.stringify(schema.const)}, got ${JSON.stringify(data)}`);
    return errors;
  }

  if (schema.enum !== undefined && !schema.enum.includes(data)) {
    errors.push(`${instancePath}: must be one of [${schema.enum.map((v) => JSON.stringify(v)).join(', ')}], got ${JSON.stringify(data)}`);
    return errors;
  }

  if (schema.type) {
    const validType =
      (schema.type === 'object' && isPlainObject(data)) ||
      (schema.type === 'array' && Array.isArray(data)) ||
      (schema.type === 'string' && typeof data === 'string') ||
      (schema.type === 'boolean' && typeof data === 'boolean') ||
      (schema.type === 'integer' && typeof data === 'number' && Number.isInteger(data)) ||
      (schema.type === 'number' && typeof data === 'number' && Number.isFinite(data));

    if (!validType) {
      errors.push(`${instancePath}: expected type "${schema.type}", got ${Array.isArray(data) ? 'array' : typeof data}`);
      return errors;
    }
  }

  if (schema.type === 'string') {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push(`${instancePath}: must have length >= ${schema.minLength}`);
    }
    if (schema.pattern !== undefined) {
      const regex = new RegExp(schema.pattern);
      if (!regex.test(data)) {
        errors.push(`${instancePath}: value ${JSON.stringify(data)} does not match pattern /${schema.pattern}/`);
      }
    }
  }

  if (schema.type === 'array') {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(`${instancePath}: must contain at least ${schema.minItems} item(s)`);
    }
    if (schema.items) {
      data.forEach((item, index) => {
        validateAgainstSchema(item, schema.items, `${instancePath}[${index}]`, errors);
      });
    }
  }

  if (schema.type === 'object') {
    const properties = schema.properties || {};
    const required = schema.required || [];

    for (const key of required) {
      if (!Object.prototype.hasOwnProperty.call(data, key) || data[key] === undefined || data[key] === null) {
        errors.push(`${instancePath}.${key}: missing required field`);
      }
    }

    if (schema.additionalProperties === false) {
      for (const key of Object.keys(data)) {
        if (!Object.prototype.hasOwnProperty.call(properties, key)) {
          errors.push(`${instancePath}.${key}: unknown property is not allowed`);
        }
      }
    }

    for (const [key, propSchema] of Object.entries(properties)) {
      if (Object.prototype.hasOwnProperty.call(data, key) && data[key] !== undefined) {
        validateAgainstSchema(data[key], propSchema, `${instancePath}.${key}`, errors);
      }
    }
  }

  return errors;
}

function validateSemanticRules(config, errors) {
  if (!config?.git) return;

  try {
    const branchRegex = new RegExp(config.git.branchPattern);
    if (!branchRegex.test(config.git.branchExample)) {
      errors.push(`$.git.branchExample: ${JSON.stringify(config.git.branchExample)} does not match $.git.branchPattern`);
    }
  } catch (err) {
    errors.push(`$.git.branchPattern: invalid RegExp (${err.message})`);
  }

  try {
    const commitRegex = new RegExp(config.git.commitPattern);
    if (!commitRegex.test(config.git.commitExample)) {
      errors.push(`$.git.commitExample: ${JSON.stringify(config.git.commitExample)} does not match $.git.commitPattern`);
    }
  } catch (err) {
    errors.push(`$.git.commitPattern: invalid RegExp (${err.message})`);
  }

  if (!config.git.protectedBranches.includes(config.git.baseBranch)) {
    errors.push(`$.git.protectedBranches: must include $.git.baseBranch (${JSON.stringify(config.git.baseBranch)})`);
  }
}

export function loadConfig({
  rootDir = DEFAULT_ROOT,
  configPath = process.env.AI_SDLC_CONFIG
    ? path.resolve(rootDir, process.env.AI_SDLC_CONFIG)
    : path.join(rootDir, 'ai-sdlc.config.json'),
  schemaPath = path.join(rootDir, 'ai-sdlc.config.schema.json'),
} = {}) {
  if (!fs.existsSync(configPath)) {
    throw new Error(`AI-SDLC config file not found: ${configPath}`);
  }
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`AI-SDLC config schema file not found: ${schemaPath}`);
  }

  let rawConfig;
  try {
    rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (err) {
    throw new Error(`Failed to parse JSON in ${configPath}: ${err.message}`);
  }

  let schema;
  try {
    schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  } catch (err) {
    throw new Error(`Failed to parse JSON in ${schemaPath}: ${err.message}`);
  }

  const errors = validateAgainstSchema(rawConfig, schema);
  if (errors.length === 0) {
    validateSemanticRules(rawConfig, errors);
  }

  if (errors.length > 0) {
    const details = errors.map((e) => `  - ${e}`).join('\n');
    throw new Error(`Invalid ai-sdlc.config.json (${errors.length} error(s)):\n${details}`);
  }

  return rawConfig;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const configArgIndex = process.argv.indexOf('--config');
    const customConfigPath = configArgIndex !== -1 ? process.argv[configArgIndex + 1] : undefined;
    if (configArgIndex !== -1 && !customConfigPath) {
      throw new Error('Missing file path after --config');
    }
    const config = loadConfig(customConfigPath ? { configPath: path.resolve(customConfigPath) } : {});
    console.log(`[ok] ai-sdlc.config.json is valid (project: ${config.project.name}, schemaVersion: ${config.schemaVersion})`);
  } catch (err) {
    console.error(`[FAIL] ${err.message}`);
    process.exit(1);
  }
}
