import type { IDataObject, INodeProperties } from 'n8n-workflow';
import { paginateList, returnAllFields, type ListConfig } from '../listOutput';
import { prepareTextLists } from '../textList';

// GET /auto-schedule/list keys each schedule by its title.
function schedulesList(body: IDataObject): unknown[] {
	const schedules = body.schedules;
	if (typeof schedules !== 'object' || schedules === null || Array.isArray(schedules)) return [];
	return Object.entries(schedules as IDataObject).map(([title, schedule]) => ({
		title,
		...(schedule as IDataObject),
	}));
}

const SCHEDULES_LIST: ListConfig = {
	results: schedulesList,
	// an account with no schedules gets HTTP 400, code 192
	noResults: (body) => body.code === 192,
};

const showOnlyForAutoSchedule = {
	resource: ['autoSchedule'],
};

export const autoScheduleDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: showOnlyForAutoSchedule,
		},
		options: [
			{
				name: 'Delete',
				value: 'deleteSchedule',
				action: 'Delete an auto schedule',
				description: 'Delete an auto-post schedule by its title',
				routing: {
					request: {
						method: 'DELETE',
						url: '/auto-schedule/delete',
					},
				},
			},
			{
				name: 'Get Pending',
				value: 'getPending',
				action: 'Get pending auto schedule posts',
				description: 'Get the posts waiting to be published via auto schedule',
				routing: {
					request: {
						method: 'GET',
						url: '/auto-schedule/pending',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList({ results: 'posts' }),
					},
				},
			},
			{
				name: 'List',
				value: 'list',
				action: 'List auto schedules',
				description: 'List the auto-post schedules set on the profile',
				routing: {
					request: {
						method: 'GET',
						url: '/auto-schedule/list',
					},
					send: {
						paginate: true,
					},
					operations: {
						pagination: paginateList(SCHEDULES_LIST),
					},
				},
			},
			{
				name: 'Set',
				value: 'set',
				action: 'Set an auto schedule',
				description: 'Create or update an auto-post schedule of publishing times',
				routing: {
					request: {
						method: 'POST',
						url: '/auto-schedule/set',
					},
					send: {
						preSend: [prepareTextLists({ excludeDates: 'Exclude Dates' })],
					},
				},
			},
		],
		default: 'list',
	},
	{
		displayName: 'Schedule Times',
		name: 'schedule',
		type: 'string',
		typeOptions: {
			multipleValues: true,
		},
		required: true,
		default: [],
		description: 'UTC times to publish at, e.g. 13:05Z or 20:15Z',
		displayOptions: {
			show: {
				resource: ['autoSchedule'],
				operation: ['set'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'schedule',
			},
		},
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		description: 'The name of the schedule. Defaults to "default" when left empty.',
		displayOptions: {
			show: {
				resource: ['autoSchedule'],
				operation: ['set', 'deleteSchedule'],
			},
		},
		routing: {
			send: {
				type: 'body',
				property: 'title',
			},
		},
	},
	...returnAllFields('autoSchedule', ['getPending', 'list']),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: {
			show: {
				resource: ['autoSchedule'],
				operation: ['set'],
			},
		},
		options: [
			{
				displayName: 'Days of Week',
				name: 'daysOfWeek',
				type: 'multiOptions',
				default: [],
				description: 'Days of the week to publish on. Publishes every day when empty.',
				options: [
					{ name: 'Friday', value: 'friday' },
					{ name: 'Monday', value: 'monday' },
					{ name: 'Saturday', value: 'saturday' },
					{ name: 'Sunday', value: 'sunday' },
					{ name: 'Thursday', value: 'thursday' },
					{ name: 'Tuesday', value: 'tuesday' },
					{ name: 'Wednesday', value: 'wednesday' },
				],
				routing: {
					send: {
						type: 'body',
						property: 'daysOfWeek',
					},
				},
			},
			{
				displayName: 'Exclude Dates',
				name: 'excludeDates',
				type: 'string',
				typeOptions: {
					multipleValues: true,
				},
				default: [],
				description: 'Dates to skip, formatted YYYY-MM-DD',
				routing: {
					send: {
						type: 'body',
						property: 'excludeDates',
					},
				},
			},
			{
				displayName: 'Start Date',
				name: 'setStartDate',
				type: 'dateTime',
				default: '',
				description: 'UTC datetime the schedule starts at',
				routing: {
					send: {
						type: 'body',
						property: 'setStartDate',
					},
				},
			},
		],
	},
];
