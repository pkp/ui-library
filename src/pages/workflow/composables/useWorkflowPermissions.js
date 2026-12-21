import {computed} from 'vue';
import {useSubmission} from '@/composables/useSubmission';
import {EditorialRoles} from '@/composables/useCurrentUser';

function hasIntersection(arr1, arr2) {
	const set = new Set(arr1);
	return arr2.some((item) => set.has(item));
}

export function useWorkflowPermissions({submission, selectedPublication}) {
	const {getActiveStage, getStageById} = useSubmission();

	const permissions = computed(() => {
		// View title, metadata, etc.
		let canAccessPublication = false;
		let canEditPublication = false;
		// Access to galleys and issue entry
		let canAccessProduction = false;
		// Ability to publish, unpublish and create versions
		let canPublish = false;
		// Access to activity log
		let canAccessEditorialHistory = false;
		// Changing submission language
		let canChangeSubmissionLanguage = false;

		let accessibleStages = [];

		if (!submission.value) {
			return {
				canAccessPublication,
				canAccessProduction,
				canEditPublication,
				canPublish,
				canAccessEditorialHistory,
				accessibleStages,
			};
		}

		const activeStage = getActiveStage(submission.value);
		const productionStage = getStageById(
			submission.value,
			pkp.const.WORKFLOW_STAGE_ID_PRODUCTION,
		);

		submission.value.stages.forEach((stage) => {
			if (stage.currentUserAssignedRoles.length) {
				accessibleStages.push(stage.id);
			}
		});

		canEditPublication = submission.value.canCurrentUserChangeMetadata;
		const isAuthor = hasIntersection(activeStage.currentUserAssignedRoles, [
			pkp.const.ROLE_ID_AUTHOR,
		]);
		// block authors from editing any version if there is a published or scheduled version
		const hasBlockedPublication = submission.value.publications.some((p) =>
			[pkp.const.STATUS_PUBLISHED, pkp.const.STATUS_SCHEDULED].includes(
				p.status,
			),
		);
		if (isAuthor && hasBlockedPublication) {
			canEditPublication = false;
		}

		if (
			hasIntersection(activeStage.currentUserAssignedRoles, [...EditorialRoles])
		) {
			canAccessPublication = true;

			if (
				hasIntersection(productionStage.currentUserAssignedRoles, [
					...EditorialRoles,
				])
			) {
				canAccessProduction = true;
			}
			// Managers and administrators may publish, unpublish and create versions.
			// An editor assigned to the submission (section editor, guest editor,
			// series editor, moderator) may when they are allowed to edit the
			// publication, unless the assignment is "recommend only". The server
			// applies the same rule, in PublicationPublishPolicy.
			const isManager = hasIntersection(
				productionStage.currentUserAssignedRoles,
				[pkp.const.ROLE_ID_SITE_ADMIN, pkp.const.ROLE_ID_MANAGER],
			);
			const isEditorWhoCanEdit =
				productionStage.currentUserAssignedRoles.includes(
					pkp.const.ROLE_ID_SUB_EDITOR,
				) && canEditPublication;
			if (
				!productionStage.currentUserCanRecommendOnly &&
				(isManager || isEditorWhoCanEdit)
			) {
				canPublish = true;
			}
		}

		if (
			hasIntersection(activeStage.currentUserAssignedRoles, [
				pkp.const.ROLE_ID_MANAGER,
				pkp.const.ROLE_ID_SITE_ADMIN,
				pkp.const.ROLE_ID_SUB_EDITOR,
			])
		) {
			canAccessEditorialHistory = true;
		}

		if (canPublish || canEditPublication) {
			canChangeSubmissionLanguage = true;
		}

		return {
			canAccessPublication,
			canAccessProduction,
			canEditPublication,
			canPublish,
			canAccessEditorialHistory,
			canChangeSubmissionLanguage,
			accessibleStages,
		};
	});

	return {permissions};
}
