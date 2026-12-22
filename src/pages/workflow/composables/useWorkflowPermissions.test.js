import {expect, test, describe, vi} from 'vitest';
import {ref} from 'vue';

const {ROLE} = vi.hoisted(() => {
	const ROLE = {
		SITE_ADMIN: 1,
		MANAGER: 16,
		SUB_EDITOR: 17,
		ASSISTANT: 4097,
		AUTHOR: 65536,
	};

	// The modules below read the role constants while they are imported
	global.pkp = {
		const: {
			ROLE_ID_SITE_ADMIN: ROLE.SITE_ADMIN,
			ROLE_ID_MANAGER: ROLE.MANAGER,
			ROLE_ID_SUB_EDITOR: ROLE.SUB_EDITOR,
			ROLE_ID_ASSISTANT: ROLE.ASSISTANT,
			ROLE_ID_AUTHOR: ROLE.AUTHOR,
			WORKFLOW_STAGE_ID_SUBMISSION: 1,
			WORKFLOW_STAGE_ID_EXTERNAL_REVIEW: 3,
			WORKFLOW_STAGE_ID_EDITING: 4,
			WORKFLOW_STAGE_ID_PRODUCTION: 5,
			STATUS_PUBLISHED: 3,
			STATUS_SCHEDULED: 5,
		},
		localeKeys: {},
	};

	return {ROLE};
});

import {useWorkflowPermissions} from './useWorkflowPermissions';

/**
 * The permissions of a user who holds `roles` on every stage of a submission
 * that is in the production stage
 */
function getPermissions({
	roles,
	recommendOnly = false,
	canChangeMetadata = true,
	publications = [],
}) {
	const submission = ref({
		canCurrentUserChangeMetadata: canChangeMetadata,
		publications,
		stages: [1, 3, 4, 5].map((id) => ({
			id,
			isActiveStage: id === 5,
			currentUserAssignedRoles: roles,
			currentUserCanRecommendOnly: recommendOnly,
		})),
	});
	const selectedPublication = ref({});

	return useWorkflowPermissions({submission, selectedPublication}).permissions
		.value;
}

describe('useWorkflowPermissions', () => {
	describe('canPublish', () => {
		test('a manager can publish', () => {
			expect(getPermissions({roles: [ROLE.MANAGER]}).canPublish).toBe(true);
		});

		test('a site administrator can publish only with a manager role', () => {
			expect(getPermissions({roles: [ROLE.SITE_ADMIN]}).canPublish).toBe(false);
			expect(
				getPermissions({roles: [ROLE.MANAGER, ROLE.SITE_ADMIN]}).canPublish,
			).toBe(true);
		});

		test('an editor assigned to the submission can publish', () => {
			expect(getPermissions({roles: [ROLE.SUB_EDITOR]}).canPublish).toBe(true);
		});

		test('an editor who may not edit the publication can not publish', () => {
			expect(
				getPermissions({roles: [ROLE.SUB_EDITOR], canChangeMetadata: false})
					.canPublish,
			).toBe(false);
		});

		test('a manager who is also the author can publish after a version is published', () => {
			expect(
				getPermissions({
					roles: [ROLE.MANAGER, ROLE.AUTHOR],
					publications: [{id: 1, status: pkp.const.STATUS_PUBLISHED}],
				}).canPublish,
			).toBe(true);
		});

		test('a "recommend only" editor can not publish', () => {
			expect(
				getPermissions({roles: [ROLE.SUB_EDITOR], recommendOnly: true})
					.canPublish,
			).toBe(false);
		});

		test('an assistant can not publish', () => {
			expect(getPermissions({roles: [ROLE.ASSISTANT]}).canPublish).toBe(false);
		});

		test('an author can not publish', () => {
			expect(getPermissions({roles: [ROLE.AUTHOR]}).canPublish).toBe(false);
		});
	});

	describe('canChangeSubmissionLanguage', () => {
		test('a manager can change the language', () => {
			expect(
				getPermissions({roles: [ROLE.MANAGER]}).canChangeSubmissionLanguage,
			).toBe(true);
		});

		test('an editor can when they may edit the publication', () => {
			expect(
				getPermissions({roles: [ROLE.SUB_EDITOR]}).canChangeSubmissionLanguage,
			).toBe(true);
			expect(
				getPermissions({roles: [ROLE.SUB_EDITOR], canChangeMetadata: false})
					.canChangeSubmissionLanguage,
			).toBe(false);
		});
	});
});
