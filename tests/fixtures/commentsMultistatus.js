/**
 * SPDX-FileCopyrightText: 2026 Conduction B.V.
 * SPDX-License-Identifier: EUPL-1.2
 */

/**
 * A multistatus answer holding these comments.
 *
 * @param {Array<object>} comments The comments.
 * @return {string} The XML.
 */
export function multistatus(comments) {
	const responses = comments.map((c) => '<d:response><d:href>/remote.php/dav/comments/files/42/' + c.id + '</d:href><d:propstat><d:prop>'
		+ `<oc:id>${c.id}</oc:id><oc:message>${c.message}</oc:message><oc:actorType>users</oc:actorType>`
		+ `<oc:actorId>${c.actorId}</oc:actorId><oc:actorDisplayName>${c.name}</oc:actorDisplayName>`
		+ `<oc:creationDateTime>${c.at}</oc:creationDateTime><oc:verb>comment</oc:verb>`
		+ '</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>').join('')
	return `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:response><d:href>/remote.php/dav/comments/files/42/</d:href></d:response>${responses}</d:multistatus>`
}
