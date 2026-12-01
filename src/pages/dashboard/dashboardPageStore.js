import {computed, ref, watch} from 'vue';

import {useFetchPaginated} from '@/composables/useFetchPaginated';
import {useFiltersForm} from '@/composables/useFiltersForm';
import {useSorting} from '@/composables/useSorting';
import {useLocalize} from '@/composables/useLocalize';
import {useModal} from '@/composables/useModal';
import {useAnnouncer} from '@/composables/useAnnouncer';
import {useUrl} from '@/composables/useUrl';
import {useQueryParams} from '@/composables/useQueryParams';
import {defineComponentStore} from '@/utils/defineComponentStore';
import {useExtender} from '@/composables/useExtender';

import {useReviewerManagerActions} from '@/managers/ReviewerManager/useReviewerManagerActions';
import {useDashboardBulkDelete} from './composables/useDashboardBulkDelete';
import {useParticipantManagerActions} from '@/managers/ParticipantManager/useParticipantManagerActions';
import {useFileManagerActions} from '@/managers/FileManager/useFileManagerActions';

import {useAppStore} from '@/stores/appStore';
import {useDashboardConfigEditorialActivity} from './composables/useDashboardConfigEditorialActivity';
import {useDashboardConfig} from './composables/useDashboardConfig';
import {useDashboardConfigReviewActivity} from './composables/useDashboardConfigReviewActivity';
import {useSubmission} from '@/composables/useSubmission';

import DashboardModalFilters from '@/pages/dashboard/modals/DashboardModalFilters.vue';

const {t, tk} = useLocalize();

// Editorial dashboard search view id - must match DashboardView::VIEW_SEARCH
const SEARCH_VIEW_ID = 'search';

const TitleTranslations = {
	editorialDashboard: tk('navigation.dashboards'),
	myReviewAssignments: tk('navigation.reviewAssignments'),
	mySubmissions: tk('navigation.mySubmissions'),
};

const TitleIcons = {
	editorialDashboard: 'Dashboard',
	myReviewAssignments: 'ReviewAssignments',
	mySubmissions: 'MySubmissions',
};

export const useDashboardPageStore = defineComponentStore(
	'dashboard',
	(props) => {
		const appStore = useAppStore();
		const extender = useExtender();

		const dashboardPage = props.dashboardPage;

		/**
		 * Minimal reviews count feature
		 */
		const contextMinReviewsPerSubmission = props.contextMinReviewsPerSubmission;

		/**
		 * ModalStore
		 */
		const {openSideModal} = useModal();

		/** Announcer */

		const {announce} = useAnnouncer();

		/** Dashboard Page */

		const dashboardPageTitle = computed(() => {
			return t(TitleTranslations[dashboardPage]);
		});
		const dashboardPageIcon = computed(() => {
			return TitleIcons[dashboardPage];
		});

		/**
		 * Url query params
		 */
		// Reactive query params parsed from the url
		const queryParamsUrl = useQueryParams();

		/**
		 * Config
		 */
		const dashboardConfig = extender.addFns(useDashboardConfig());
		const leftControlItems = computed(() =>
			dashboardConfig.getLeftControls({dashboardPage: dashboardPage}),
		);
		const rightControlItems = computed(() => {
			const items = dashboardConfig.getRightControls({
				dashboardPage: dashboardPage,
			});
			// The side nav search box owns the query on the search view, so hide the in-page search control.
			if (currentViewId.value === SEARCH_VIEW_ID) {
				return items.filter(
					(item) => item.component !== 'DashboardControlSearch',
				);
			}
			return items;
		});

		/**
		 * Views
		 */
		const views = ref(props.views);
		const currentViewId = computed(() => {
			// does it exist
			const view = views.value.find(
				(view) => view.id === queryParamsUrl.currentViewId,
			);
			if (view) {
				return queryParamsUrl.currentViewId;
			} else {
				// fallback to first available view
				queryParamsUrl.currentViewId = views.value[0].id;
				return views.value[0].id;
			}
		});

		// The view the user was on before searching - so we can return there once the search is cleared.
		let _preSearchViewId = null;

		// reset filters when the view gets changed from menu
		watch(
			() => queryParamsUrl.currentViewId,
			(newCurrentViewId, prevCurrentViewId) => {
				if (newCurrentViewId !== prevCurrentViewId) {
					if (newCurrentViewId === SEARCH_VIEW_ID) {
						_preSearchViewId = prevCurrentViewId ?? null;
					} else if (prevCurrentViewId === SEARCH_VIEW_ID) {
						// Left search by another path (e.g. the sidebar X) - drop the saved view.
						_preSearchViewId = null;
					}
					currentPage.value = 1;
					clearAllFilters();
					// Reset the phrase only when moving to a normal view. The search view keeps its phrase.
					if (newCurrentViewId !== SEARCH_VIEW_ID) {
						resetSearchPhrase();
					}
				}
			},
		);

		const currentView = computed(
			() => views.value.find((view) => view.id === currentViewId.value) || {},
		);

		/**
		 * Columns
		 */
		const columns = computed(() =>
			dashboardConfig.getColumns({
				dashboardPage: dashboardPage,
			}),
		);

		/**
		 * Search Phrase
		 */
		const searchPhrase = computed(() => {
			return queryParamsUrl.searchPhrase || '';
		});
		function setSearchPhrase(value) {
			queryParamsUrl.searchPhrase = value;
			currentPage.value = 1;
		}
		function resetSearchPhrase() {
			queryParamsUrl.searchPhrase = undefined;
		}

		// The search pill's X drops just the phrase - if filters remain we stay so they keep working.
		// The watcher below leaves the view once nothing's left.
		function clearSearch() {
			queryParamsUrl.searchPhrase = undefined;
		}

		/**
		 * Filters Modal
		 */
		const isModalOpenedFilters = ref(false);
		function openFiltersModal() {
			openSideModal(DashboardModalFilters, {
				filtersFormInitial: filtersForm,
				onUpdateFiltersForm: updateFiltersForm,
			});
		}

		/**
		 * Filters form
		 */
		const filtersForm = ref(props.filtersForm);

		const {
			filtersFormList,
			filtersFormQueryParamsApi,
			filtersFormQueryParams,
			updateFiltersForm,
			clearFiltersForm,
			clearFiltersFormField,
			initFiltersFormFromQueryParams,
		} = useFiltersForm(filtersForm);

		watch(filtersFormQueryParams, (paramsToApply) => {
			Object.keys(paramsToApply).forEach((paramKey) => {
				if (
					JSON.stringify(queryParamsUrl[paramKey]) !==
					JSON.stringify(paramsToApply[paramKey])
				) {
					queryParamsUrl[paramKey] = paramsToApply[paramKey];
				}
			});
		});

		// Theoretically initFiltersFormFromQueryParams could be called only on the page load.
		// Motivation to use watch here is to keep using the url as source of the truth, to
		// catch bugs early, without testing all possible filters being loaded just from the url.
		watch(
			queryParamsUrl,
			(newQueryParamsUrl) => {
				initFiltersFormFromQueryParams(newQueryParamsUrl);
			},
			{immediate: true},
		);

		// On the search view, when the phrase and all filters are gone there's nothing left to search,
		// so go back to the view the user came from - or the first view if the search began elsewhere.
		watch([searchPhrase, filtersFormList], ([phrase, filters]) => {
			if (
				queryParamsUrl.currentViewId === SEARCH_VIEW_ID &&
				!phrase &&
				!filters.length
			) {
				queryParamsUrl.currentViewId = _preSearchViewId ?? views.value[0].id;
				_preSearchViewId = null;
			}
		});

		// Clear the filters from the form and the url. The url feeds back into the form, so clearing
		// just the form lets the url add the filters right back.
		function clearAllFilters() {
			Object.keys(filtersFormQueryParams.value).forEach((key) => {
				queryParamsUrl[key] = undefined;
			});
			clearFiltersForm();
		}

		/**
		 * Sorting
		 */
		const {sortDescriptor, sortQueryParamsApi, applySort, sortQueryParams} =
			useSorting();

		// initially apply the sort query params
		if (queryParamsUrl.sortColumn) {
			applySort(queryParamsUrl.sortColumn, queryParamsUrl.sortDirection);
		}

		// apply the sort query params to the url
		watch(sortQueryParams, (newSortQueryParams) => {
			queryParamsUrl.sortColumn = newSortQueryParams.sortColumn;
			queryParamsUrl.sortDirection = newSortQueryParams.sortDirection;
		});

		/**
		 * Submissions
		 */
		const currentPage = ref(1);
		function setCurrentPage(_currentPage) {
			currentPage.value = _currentPage;
		}
		const countPerPage = ref(props.countPerPage);
		const {apiUrl} = useUrl('_submissions');

		const submissionsUrl = computed(() => {
			return currentView.value?.op
				? apiUrl.value + '/' + currentView.value.op
				: apiUrl.value;
		});
		const submissionsQuery = computed(() => ({
			searchPhrase: searchPhrase.value || undefined,
			...currentView.value.queryParams,
			...filtersFormQueryParamsApi.value,
			...sortQueryParamsApi.value,
		}));
		const {
			items: submissions,
			pagination: submissionsPagination,
			isLoading: isSubmissionsLoading,
			fetch: _fetchSubmissions,
		} = useFetchPaginated(submissionsUrl, {
			currentPage,
			pageSize: countPerPage,
			query: submissionsQuery,
			// to avoid multiple fetch calls while view changing watchers triggers query params recalculation
			debouncedMs: 2,
		});

		function fetchSubmissions(updateViewCount = true) {
			_fetchSubmissions();
			if (updateViewCount) {
				appStore.triggerReloadViewsCount(dashboardPage);
			}
		}

		watch(
			[submissionsUrl, submissionsQuery, currentPage],
			async () => {
				if (!apiUrl.value) {
					return;
				}

				if (currentViewId.value === null) {
					return;
				}

				announce(t('common.loading'));

				await fetchSubmissions({clearData: true});
				announce(t('common.loaded'));
			},
			{immediate: false},
		);
		// initial fetchSubmission should not trigger the view count reload as thats being
		// already trigger by SideNav to get initial values for all dashboards
		fetchSubmissions(false);

		const reviewerManagerActions = useReviewerManagerActions(props);
		const participantManagerActions = useParticipantManagerActions(props);
		const fileManagerActions = useFileManagerActions();
		const {getCurrentPublication} = useSubmission();

		async function refetchCallback() {
			await fetchSubmissions();
		}

		/**
		 * Bulk delete
		 */
		const {
			bulkDeleteIsAvailableForUser,

			bulkDeleteSelectionEnabled,
			bulkDeleteSelectionEnable,
			bulkDeleteSelectionDisable,

			bulkDeleteSelectedItems,
			bulkDeleteSelectItem,
			bulkDeleteDeselectItem,
			bulkDeleteSubmissionIdsCanBeDeleted,
			bulkDeleteActionDelete,

			bulkDeleteResetSelection,
		} = useDashboardBulkDelete({
			submissions,
			dashboardPage: dashboardPage,
			onSubmissionDeleteCallback: () => {
				fetchSubmissions();
			},
		});

		// reset selection when changing view/search/filters
		watch(submissionsQuery, () => {
			bulkDeleteResetSelection();
		});

		/**
		 * Reviewer actions,
		 * available for review assignments popup
		 */
		function openReviewerForm({submissionId}) {
			const {redirectToPage} = useUrl(
				`reviewer/submission/${encodeURIComponent(submissionId)}`,
				{},
			);

			redirectToPage();
		}

		function enrichActionArgs({submissionId, ...args}) {
			const submission = submissions.value.find(
				(submission) => submission.id === submissionId,
			);
			const selectedPublication = getCurrentPublication(submission);

			return {
				submissionStageId: submission.stageId,
				submission,
				submissionId,
				selectedPublication,
				recommendations: props.recommendations,
				isCompetingInterestsRequested:
					props.publicationSettings.isCompetingInterestsRequested,
				...args,
			};
		}
		function reviewerAddReviewer({reviewRoundId, submissionId}) {
			reviewerManagerActions.reviewerAddReviewer(
				enrichActionArgs({reviewRoundId, submissionId}),
				refetchCallback,
			);
		}

		function reviewerResendRequest({reviewAssignment, submissionId}) {
			reviewerManagerActions.reviewerResendRequest(
				enrichActionArgs({reviewAssignment, submissionId}),
				refetchCallback,
			);
		}

		function reviewerEditReview({reviewAssignment, submissionId}) {
			reviewerManagerActions.reviewerEditReview(
				enrichActionArgs({reviewAssignment, submissionId}),
				refetchCallback,
			);
		}

		function reviewerReviewDetails({reviewAssignment, submissionId}) {
			reviewerManagerActions.reviewerReviewDetails(
				enrichActionArgs({reviewAssignment, submissionId}),
				refetchCallback,
			);
		}

		function reviewerCancelReviewer({reviewAssignment, submissionId}) {
			reviewerManagerActions.reviewerCancelReviewer(
				enrichActionArgs({reviewAssignment, submissionId}),
				refetchCallback,
			);
		}

		function reviewerUnassignReviewer({reviewAssignment, submissionId}) {
			reviewerManagerActions.reviewerUnassignReviewer(
				enrichActionArgs({reviewAssignment, submissionId}),
				refetchCallback,
			);
		}

		function reviewerReinstateReviewer({reviewAssignment, submissionId}) {
			reviewerManagerActions.reviewerReinstateReviewer(
				enrichActionArgs({reviewAssignment, submissionId}),
				refetchCallback,
			);
		}

		/**
		 * File Manager actions
		 */
		function fileUpload(args) {
			fileManagerActions.fileUpload(enrichActionArgs(args), refetchCallback);
		}

		/**
		 * Participants Actions
		 *
		 * */
		function participantAssign({submissionId}) {
			participantManagerActions.participantAssign(
				enrichActionArgs({submissionId}),
				refetchCallback,
			);
		}

		/**
		 * Modals
		 */
		const selectedSubmission = ref(null);

		/**
		 * Workflow submission Modal
		 */

		// Tracking which submissionId is opened in workflow modal for query params
		const workflowSubmissionId = computed(() => {
			return parseInt(queryParamsUrl.workflowSubmissionId);
		});

		function openWorkflowModal(submissionId) {
			queryParamsUrl.workflowSubmissionId = submissionId;

			// Accessibility
			// Provide title when available so its available to screenreader before publication details are fetched
			let title = null;
			const submission = submissions.value.find(
				(submission) => submission.id === submissionId,
			);
			if (submission) {
				const {getCurrentPublication} = useSubmission();
				const publication = getCurrentPublication(submission);
				title = publication.authorsStringShort;
			}

			openSideModal(
				'WorkflowPage',
				{
					submissionId,
					pageInitConfig: props,
					title,
				},
				{
					onClose: async () => {
						queryParamsUrl.workflowSubmissionId = null;
						queryParamsUrl.workflowMenuKey = null;
						// Always refresh the whole submissions list to get their most updated state
						await fetchSubmissions();
					},
				},
			);
		}
		if (queryParamsUrl.workflowSubmissionId) {
			openWorkflowModal(parseInt(queryParamsUrl.workflowSubmissionId));
		}

		function openSubmissionWizard({submissionId}) {
			const {redirectToPage} = useUrl(`submission?id=${submissionId}`);
			redirectToPage();
		}

		/**
		 * Config functions for editorial activity
		 * */
		const dashboardConfigEditorialActivity = extender.addFns(
			useDashboardConfigEditorialActivity(),
		);

		function getEditorialActivityForEditorialDashboard(args) {
			const configArgs = {
				...args,
				dashboardPage,
				contextMinReviewsPerSubmission,
			};
			const activity =
				dashboardConfigEditorialActivity.getEditorialActivityForEditorialDashboard(
					configArgs,
				);

			// Some statuses return an empty object rather than a list, which has nothing to add to
			if (!Array.isArray(activity)) {
				return activity;
			}

			return [
				...activity,
				...dashboardConfigEditorialActivity.getAuthorResponseActivityForEditorialDashboard(
					configArgs,
				),
			];
		}

		function getEditorialActivityForMySubmissions(args) {
			return dashboardConfigEditorialActivity.getEditorialActivityForMySubmissions(
				{
					...args,
					dashboardPage,
				},
			);
		}

		function getEditorialActivityForMyReviewAssignments(args) {
			return dashboardConfigEditorialActivity.getEditorialActivityForMyReviewAssignments(
				{
					...args,
					dashboardPage,
				},
			);
		}

		/**
		 * Config functions for individual review assignments within editorial activity
		 * */

		const dashboardConfigReviewActivity = extender.addFns(
			useDashboardConfigReviewActivity({
				recommendations: props.recommendations,
			}),
		);

		function getReviewActivityIndicatorProps(args) {
			return dashboardConfigReviewActivity.getReviewActivityIndicatorProps({
				...args,
				dashboardPage,
			});
		}

		function getReviewActivityIndicatorPopoverProps(args) {
			return dashboardConfigReviewActivity.getReviewActivityIndicatorPopoverProps(
				{
					...args,
					dashboardPage,
				},
			);
		}

		return {
			// Dashboard
			dashboardPage,
			dashboardPageTitle,
			dashboardPageIcon,

			// Config
			leftControlItems,
			rightControlItems,

			// Views
			views,
			currentViewId,
			currentView,

			// Columns
			columns,

			// Search Phrase
			searchPhrase,
			setSearchPhrase,
			resetSearchPhrase,
			clearSearch,

			// Filters Form
			filtersForm,
			filtersFormList,
			filtersFormQueryParamsApi,
			filtersFormQueryParams,
			updateFiltersForm,
			clearFiltersForm,
			clearAllFilters,
			clearFiltersFormField,

			// Sorting
			sortDescriptor,
			sortQueryParamsApi,
			applySort,

			// Submissions
			submissions,
			submissionsPagination,
			isSubmissionsLoading,
			fetchSubmissions,
			setCurrentPage,

			// Bulk delete
			bulkDeleteIsAvailableForUser,

			bulkDeleteSelectionEnabled,
			bulkDeleteSelectionEnable,
			bulkDeleteSelectionDisable,

			bulkDeleteSelectedItems,
			bulkDeleteSelectItem,
			bulkDeleteDeselectItem,
			bulkDeleteSubmissionIdsCanBeDeleted,
			bulkDeleteActionDelete,

			// Workflow Page
			workflowSubmissionId,

			// Reviewer listing
			openReviewerForm,

			// File manager actions
			fileUpload,

			// Reviewer manager actions
			reviewerAddReviewer,
			reviewerReviewDetails,
			reviewerResendRequest,
			reviewerEditReview,
			reviewerCancelReviewer,
			reviewerUnassignReviewer,
			reviewerReinstateReviewer,

			// Participant manager actions
			participantAssign,

			// Modals
			selectedSubmission,

			// Workflow Modal
			openWorkflowModal,

			openSubmissionWizard,

			// Filters Modal
			isModalOpenedFilters,
			openFiltersModal,

			// expose useEditorialLogic methods
			getEditorialActivityForEditorialDashboard,
			getEditorialActivityForMySubmissions,
			getEditorialActivityForMyReviewAssignments,

			getReviewActivityIndicatorProps,
			getReviewActivityIndicatorPopoverProps,

			// Minimal reviews count feature
			contextMinReviewsPerSubmission,

			// Expose component forms, so managers and other dashboard/workflow component can access them
			componentForms: props.componentForms,

			// Extender
			extender,
			props,
		};
	},
);
