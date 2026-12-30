import { genericError, networkError, parseResponseError } from '../../src/utils/errors.js'

describe('parseResponseError', () => {
	it('parses 404 errors', async () => {
		const response = {
			status: 404,
			statusText: 'Not Found',
			json: () => Promise.resolve({ message: 'Not found' }),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.status).toBe(404)
		expect(error.message).toContain('client')
		expect(error.isValidation).toBe(false)
		expect(error.toString()).toBe(error.message)
	})

	it('parses validation errors (400)', async () => {
		const response = {
			status: 400,
			statusText: 'Bad Request',
			json: () => Promise.resolve({
				errors: { name: 'Name is required' },
			}),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.status).toBe(400)
		expect(error.isValidation).toBe(true)
		expect(error.fields).toBeTruthy()
		// The actual field message surfaces instead of a generic fallback.
		expect(error.message).toBe('Name is required')
	})

	it('surfaces a bare-string JSON body as the validation message', async () => {
		// OpenRegister object-save returns the message as a bare JSON string:
		// `new JSONResponse(data: $e->getMessage())`, so response.json() is a string.
		const detail = "Property 'client' should match format 'uuid' but 'alice' does not. Please provide a value in the correct format."
		const response = {
			status: 400,
			statusText: 'Bad Request',
			json: () => Promise.resolve(detail),
		}

		const error = await parseResponseError(response, 'pipelinq-contact')

		expect(error.status).toBe(400)
		expect(error.isValidation).toBe(true)
		// The real message surfaces instead of "Validation failed for pipelinq-contact".
		expect(error.message).toBe(detail)
	})

	it('surfaces the message from an array of { property, message } errors', async () => {
		const detail = "Property 'slaDeadline' should match format 'date-time' but '2026-06-18T10:14' does not."
		const response = {
			status: 400,
			statusText: 'Bad Request',
			json: () => Promise.resolve({
				status: 'error',
				message: 'Validation failed',
				errors: [{ property: 'slaDeadline', message: detail }],
			}),
		}

		const error = await parseResponseError(response, 'pipelinq-complaint')

		expect(error.isValidation).toBe(true)
		expect(error.message).toBe(detail)
		expect(error.message).not.toContain('Validation failed for')
	})

	it('joins multiple validation messages', async () => {
		const response = {
			status: 400,
			statusText: 'Bad Request',
			json: () => Promise.resolve({
				errors: ['Title is required', 'Category is required'],
			}),
		}

		const error = await parseResponseError(response, 'complaint')

		expect(error.message).toBe('Title is required\nCategory is required')
	})

	it('falls back to a generic message when no detail is usable', async () => {
		const response = {
			status: 400,
			statusText: 'Bad Request',
			json: () => Promise.resolve({ errors: [{}] }),
		}

		const error = await parseResponseError(response, 'complaint')

		expect(error.message).toBe('Validation failed for complaint')
	})

	it('parses validation errors (422)', async () => {
		const response = {
			status: 422,
			statusText: 'Unprocessable Entity',
			json: () => Promise.resolve({
				validationErrors: { email: 'Invalid format' },
			}),
		}

		const error = await parseResponseError(response, 'contact')

		expect(error.status).toBe(422)
		expect(error.isValidation).toBe(true)
	})

	it('takes a 422 sentence over its machine slug', async () => {
		const response = {
			status: 422,
			json: () => Promise.resolve({ error: 'malware-found', file: 'eicar.txt', message: 'Upload refused: malware found in "eicar.txt" (Eicar-Test-Signature)' }),
		}

		const error = await parseResponseError(response, 'files')

		expect(error.message).toBe('Upload refused: malware found in "eicar.txt" (Eicar-Test-Signature)')
		expect(error.details).toBe('malware-found')
	})

	it('keeps a 422 slug when no sentence comes with it', async () => {
		const response = {
			status: 422,
			json: () => Promise.resolve({ error: 'malware-found' }),
		}

		const error = await parseResponseError(response, 'files')

		expect(error.message).toBe('malware-found')
	})

	it('handles 401 unauthorized', async () => {
		const response = {
			status: 401,
			statusText: 'Unauthorized',
			json: () => Promise.resolve({}),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.message).toContain('log in')
	})

	it('handles 403 forbidden', async () => {
		const response = {
			status: 403,
			statusText: 'Forbidden',
			json: () => Promise.resolve({}),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.message).toContain('permission')
	})

	// @spec openspec/specs/api-errors/spec.md
	it('names the server reason for a 403 (a refusal that says what to do)', async () => {
		const detail = 'An nc-organisation object cannot be deleted through the object API. Merge it instead.'
		const response = {
			status: 403,
			statusText: 'Forbidden',
			json: () => Promise.resolve({ error: detail }),
		}

		const error = await parseResponseError(response, 'organisation')

		expect(error.message).toBe(detail)
	})

	it('keeps the permission text for a 403 that carries only a slug', async () => {
		const response = {
			status: 403,
			statusText: 'Forbidden',
			json: () => Promise.resolve({ error: 'forbidden' }),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.message).toBe('You do not have permission to perform this action')
	})

	it('handles 409 conflict', async () => {
		const response = {
			status: 409,
			statusText: 'Conflict',
			json: () => Promise.resolve({}),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.message).toContain('modified')
	})

	// @spec openspec/specs/api-errors/spec.md
	it('names the server reason for a 409 (a locked record)', async () => {
		const detail = 'Cannot write to this object: it was frozen by admin on 2026-11-30T09:32:22+00:00. Unfreeze it before changing it.'
		const response = {
			status: 409,
			statusText: 'Conflict',
			json: () => Promise.resolve({ title: 'Conflict', status: 409, detail, error: detail }),
		}

		const error = await parseResponseError(response, 'ticket')

		expect(error.message).toBe(detail)
	})

	it('takes a 409 message over its machine slug', async () => {
		const response = {
			status: 409,
			json: () => Promise.resolve({ error: 'precondition-unmet', message: 'Close the ticket first.' }),
		}

		const error = await parseResponseError(response, 'ticket')

		expect(error.message).toBe('Close the ticket first.')
	})

	it('keeps the race text for a 409 that carries only a slug', async () => {
		const response = {
			status: 409,
			json: () => Promise.resolve({ error: 'precondition-unmet' }),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.message).toBe('This client was modified by another user. Please reload.')
	})

	it('handles 500 server error', async () => {
		const response = {
			status: 500,
			statusText: 'Internal Server Error',
			json: () => Promise.resolve({}),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.message).toContain('server error')
	})

	it('handles non-JSON response body', async () => {
		const response = {
			status: 500,
			statusText: 'Internal Server Error',
			json: () => Promise.reject(new Error('not json')),
		}

		const error = await parseResponseError(response, 'client')

		expect(error.status).toBe(500)
		expect(error.details).toBeNull()
	})
})

describe('networkError', () => {
	it('creates a network error with status 0', () => {
		const error = networkError(new TypeError('Failed to fetch'))

		expect(error.status).toBe(0)
		expect(error.message).toContain('Failed to fetch')
		expect(error.isValidation).toBe(false)
	})

	it('uses fallback message when error has no message', () => {
		const error = networkError(new Error(''))

		expect(error.message).toContain('network error')
	})
})

describe('genericError', () => {
	it('creates a generic error from an exception', () => {
		const error = genericError(new Error('Something broke'))

		expect(error.status).toBeNull()
		expect(error.message).toBe('Something broke')
		expect(error.isValidation).toBe(false)
	})
})
