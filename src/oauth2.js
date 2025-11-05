'use strict';
const { urlParams } = require('./utils');
const request = require('./request');

module.exports = function (config) {
	const app_name = config.APP_NAME
	const auth_url = config.auth_url;
	const token_url = config.token_url;
	const refresh_token_url = config.refresh_token_url
	const client_id = config.client_id;
	const redirect_uri = config.redirect_uri;
	const auth_query_params = config.auth_query_params;

	
	// Set scope deliminator.
	let scope_deliminator = " ";
	if (config.scope_deliminator) {
		scope_deliminator = config.scope_deliminator;
	}
	const scope = config.scope.join(scope_deliminator);

	const getToken = async (grant) => {
		

		const redirectUri = grant.app_id && grant.workspace ? `${redirect_uri}?app_id=${grant.app_id}&workspace=${grant.workspace}` : grant.app_id ? `${redirect_uri}?app_id=${grant.app_id}` : redirect_uri;
		const clientId = grant.app_id || client_id;
		delete grant.app_id
		delete grant.workspace


		const params = {
			redirect_uri: redirectUri,
			authorization_code: grant.code,
			"realm": app_name
		};

		const request_config = {
			url: token_url,
			method: "POST",
			headers: {
				'Content-Type': 'application/json'
			},
			form: params,
		};

		try {
			let data = await request(request_config);

			data = JSON.parse(data)
			if (data.header.response_code == 200) {
				return data;
			}
			else {
				let err = new Error('FAILED_TO_REFRESH_TOKEN');
				err.response = data;
				throw err;
			}
		}
		catch (err) {
			throw err;
		}
	}

	const getRefreshToken = async (grant) => {
	  
		const params = {
		  refresh_token: grant.refresh_token,
		  realm: app_name
		};
	  	  
		const request_config = {
		  url: refresh_token_url,
		  method: "POST",
		  headers: {
			"Content-Type": "application/json"
		  },
		  body: JSON.stringify(params)
		};
	  
		try {
		  let data = await request(request_config);
	  
		  data = JSON.parse(data);
		  if (data.header.response_code == 200) {
			return data;
		  } else {
			let err = new Error("FAILED_TO_REFRESH_TOKEN");
			err.response = data;
			throw err;
		  }
		} catch (err) {
		  throw err;
		}
	  };
	  

	this.begin = (win, callback) => {
		// Remove menu from the BrowserWindow.
		win.setMenu(null);

		let authorize_url = `${auth_url}?response_type=code`;
		authorize_url += `&client_id=${client_id}`;
		authorize_url += `&scope=${encodeURIComponent(scope)}`;
		authorize_url += `&redirect_uri=${encodeURIComponent(redirect_uri)}`;
		if (auth_query_params) {
			for (const param in auth_query_params) {
				authorize_url += `&${param}=${auth_query_params[param]}`
			}
		}

		win.webContents.on('will-redirect', async (event, url, httpResponseCode, statusText) => {

			if (url.startsWith(redirect_uri)) {
				const params = urlParams(url);
				if (params.hasOwnProperty('code')) {
					try {
						const grant = {
							grant_type: "authorization_code",
							code: params.code,
							app_id: params.app_id,
							workspace: params.workspace
						};

						const data = await getToken(grant);
						data.additional_params = {}
						if (params.workspace) {
							data.additional_params.workspace = params.workspace
						}

						if (params.app_id) {
							data.additional_params.client_id = params.app_id
						}
						callback(null, data);
					}
					catch (err) {
						callback(err, null);
					}

					win.close();
				}
				else {
					const error = new Error('AUTH_FAILED');
					error.response = params;
					callback(error, null);
				}
			}
		});
		win.loadURL(authorize_url);
	}

	this.refreshToken = async (refresh_token) => {
		const grant = {
			"realm": app_name,
			"refresh_token": refresh_token
		};

		try {
			const data = await getRefreshToken(grant);
			return data;
		}
		catch (err) {
			throw err;
		}
	}
}