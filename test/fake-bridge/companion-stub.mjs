// Stand-in for @companion-module/base that records what the module reports
export class InstanceBase {
	statuses = []
	logs = []
	variableValues = {}
	feedbackChecks = 0

	log(level, message) {
		this.logs.push(`${level}: ${message}`)
	}
	updateStatus(status, message) {
		this.statuses.push([status, message])
	}
	saveConfig() {}
	setActionDefinitions(definitions) {
		this.actionDefinitions = definitions
	}
	setFeedbackDefinitions(definitions) {
		this.feedbackDefinitions = definitions
	}
	setVariableDefinitions(definitions) {
		this.variableDefinitions = definitions
	}
	setVariableValues(values) {
		Object.assign(this.variableValues, values)
	}
	checkFeedbacks() {
		this.feedbackChecks++
	}
}

export const InstanceStatus = {
	Ok: 'ok',
	Connecting: 'connecting',
	ConnectionFailure: 'connection_failure',
	BadConfig: 'bad_config',
}
export const Regex = { IP: '' }
export const combineRgb = () => 0
export const runEntrypoint = () => {}
