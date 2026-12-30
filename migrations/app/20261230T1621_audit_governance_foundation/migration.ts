#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0ec7137993e3c9ee221a940a2636571d437cf025d224aa3870550fefca639f1c/contract';
import startContract from '../../snapshots/0ec7137993e3c9ee221a940a2636571d437cf025d224aa3870550fefca639f1c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e930969e57e00be5b9043456890f0ef65c23fe3d0f7e9914ad33e84d33d84650/contract';
import endContract from '../../snapshots/e930969e57e00be5b9043456890f0ef65c23fe3d0f7e9914ad33e84d33d84650/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'AuditApprovalDecisionValue',
        members: ['APPROVED', 'REJECTED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'SecurityAlertStatus',
        members: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'CLOSED'],
      }),
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'SecurityIncidentStatus',
        members: ['OPEN', 'INVESTIGATING', 'CONTAINED', 'RESOLVED', 'CLOSED'],
      }),
      this.dropIndex({
        schema: 'public',
        table: 'audit_approval_policy',
        index: 'audit_approval_policy_policyName_idx_211c075b',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'audit_approval_request',
        index: 'audit_approval_request_approvalToken_idx_8963c02d',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'coupon_usage',
        index: 'coupon_usage_orderId_idx_d284871b',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'product_type_config',
        index: 'product_type_config_type_idx_b6b604ea',
      }),
      this.dropIndex({ schema: 'public', table: 'stocks', index: 'stocks_productId_idx_5858600a' }),
      this.dropIndex({
        schema: 'public',
        table: 'variant_attribute_config',
        index: 'variant_attribute_config_attribute_idx_43029737',
      }),
      this.dropIndex({
        schema: 'public',
        table: 'wishlist_config',
        index: 'wishlist_config_feature_idx_f1344f9f',
      }),
      this.createTable({
        schema: 'public',
        table: 'audit_approval_decision',
        columns: [
          col('approverId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('approverLevel', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('approverRole', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('decidedAt', 'timestamptz(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('decision', '"AuditApprovalDecisionValue"', {
            notNull: true,
            codecRef: {
              codecId: 'pg/enum@1',
              typeParams: { typeName: 'AuditApprovalDecisionValue' },
            },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('requestId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'], { name: 'audit_approval_decision_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'audit_chain_head',
        columns: [
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('lastEventId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('lastHash', 'character varying(64)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 64 } },
          }),
          col('sequence', 'int8', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/int8@1' },
          }),
          col('streamId', 'character varying(120)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
          }),
          col('updatedAt', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
        ],
        constraints: [primaryKey(['id'], { name: 'audit_chain_head_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'audit_integrity_check',
        columns: [
          col('checkedAt', 'timestamptz(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('details', 'jsonb', { codecRef: { codecId: 'pg/jsonb@1' } }),
          col('eventsChecked', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('firstInvalidEventId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('fromSequence', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('streamId', 'character varying(120)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
          }),
          col('toSequence', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('valid', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
        ],
        constraints: [primaryKey(['id'], { name: 'audit_integrity_check_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'security_alert',
        columns: [
          col('acknowledgedAt', 'timestamptz(6)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('actorId', 'character varying(120)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('evidence', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('ipAddress', 'character varying(45)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 45 } },
          }),
          col('openedAt', 'timestamptz(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('resolvedAt', 'timestamptz(6)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('ruleId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('severity', '"AuditSeverity"', {
            notNull: true,
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'AuditSeverity' } },
          }),
          col('status', '"SecurityAlertStatus"', {
            notNull: true,
            default: lit('OPEN'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'SecurityAlertStatus' } },
          }),
          col('title', 'character varying(255)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 255 } },
          }),
          col('traceId', 'character varying(120)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
          }),
        ],
        constraints: [primaryKey(['id'], { name: 'security_alert_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'security_incident',
        columns: [
          col('alertId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('assigneeId', 'character varying(120)', {
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('openedAt', 'timestamptz(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('resolution', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('resolvedAt', 'timestamptz(6)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('status', '"SecurityIncidentStatus"', {
            notNull: true,
            default: lit('OPEN'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'SecurityIncidentStatus' } },
          }),
          col('summary', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
        ],
        constraints: [primaryKey(['id'], { name: 'security_incident_pkey' })],
      }),
      this.createTable({
        schema: 'public',
        table: 'security_rule',
        columns: [
          col('config', 'jsonb', { notNull: true, codecRef: { codecId: 'pg/jsonb@1' } }),
          col('createdAt', 'timestamptz(6)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('enabled', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'character varying(120)', {
            notNull: true,
            codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
          }),
          col('severity', '"AuditSeverity"', {
            notNull: true,
            default: lit('WARNING'),
            codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'AuditSeverity' } },
          }),
          col('updatedAt', 'timestamptz(6)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
          }),
        ],
        constraints: [primaryKey(['id'], { name: 'security_rule_pkey' })],
      }),
      this.addColumn({
        schema: 'public',
        table: 'audit_outbox',
        column: col('deadLetteredAt', 'timestamptz(6)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'audit_outbox',
        column: col('eventId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'audit_outbox',
        column: col('eventType', 'character varying(120)', {
          notNull: true,
          default: lit('LEGACY_AUDIT_EVENT'),
          codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'audit_outbox',
        column: col('lockedBy', 'character varying(120)', {
          codecRef: { codecId: 'sql/varchar@1', typeParams: { length: 120 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'audit_outbox',
        column: col('lockedUntil', 'timestamptz(6)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 6 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'audit_outbox',
        column: col('schemaVersion', 'int4', {
          notNull: true,
          default: lit(1),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'audit_approval_decision',
        constraint: 'audit_approval_decision_request_approver_key',
        columns: ['requestId', 'approverId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'audit_chain_head',
        constraint: 'audit_chain_head_streamId_key',
        columns: ['streamId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'audit_outbox',
        constraint: 'audit_outbox_eventId_key',
        columns: ['eventId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'security_rule',
        constraint: 'security_rule_name_key',
        columns: ['name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_approval_decision',
        index: 'audit_approval_decision_requestId_idx_fd667f92',
        columns: ['requestId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_approval_decision',
        index: 'audit_approval_decision_request_decided_idx_c91f7014',
        columns: ['requestId', 'decidedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_integrity_check',
        index: 'audit_integrity_check_stream_checked_idx_36760cad',
        columns: ['streamId', 'checkedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_outbox',
        index: 'audit_outbox_eventType_created_idx_e619d007',
        columns: ['eventType', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'audit_outbox',
        index: 'audit_outbox_retry_idx_21442413',
        columns: ['failedAt', 'deadLetteredAt', 'nextAttemptAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_alert',
        index: 'security_alert_ruleId_idx_05e770f7',
        columns: ['ruleId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_alert',
        index: 'security_alert_rule_opened_idx_6540fb68',
        columns: ['ruleId', 'openedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_alert',
        index: 'security_alert_status_severity_opened_idx_cd1d7327',
        columns: ['status', 'severity', 'openedAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_incident',
        index: 'security_incident_alertId_idx_7e6f67f2',
        columns: ['alertId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'security_incident',
        index: 'security_incident_status_opened_idx_3b937d4f',
        columns: ['status', 'openedAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'audit_approval_decision',
        foreignKey: {
          name: 'audit_approval_decision_requestId_fkey',
          columns: ['requestId'],
          references: { schema: 'public', table: 'audit_approval_request', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'security_alert',
        foreignKey: {
          name: 'security_alert_ruleId_fkey',
          columns: ['ruleId'],
          references: { schema: 'public', table: 'security_rule', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'security_incident',
        foreignKey: {
          name: 'security_incident_alertId_fkey',
          columns: ['alertId'],
          references: { schema: 'public', table: 'security_alert', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'audit_approval_decision' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
