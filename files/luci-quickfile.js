'use strict';
'require view';
'require uci';

/* 默认端口：与 /etc/config/quickfile 的 port 保持一致 */
const QF_PORT = '8080';

return view.extend({
	load: function () {
		return uci.load('quickfile');
	},

	iframeURL: function () {
		let url = (uci.get('quickfile', 'main', 'iframe_url') || '').trim();
		let port = uci.get('quickfile', 'main', 'port');

		port = (port == null || port === '') ? QF_PORT : String(port).trim();

		if (url === '')
			url = 'http://' + window.location.hostname + ':' + port + '/';
		else if (url.charAt(url.length - 1) !== '/')
			url += '/';

		return url;
	},

	render: function () {
		const url = this.iframeURL();

		return E('div', {
			'style': 'width:100%;max-width:1600px;height:calc(100vh - 140px);min-height:600px;overflow:hidden;border-radius:10px;'
		}, [
			E('iframe', {
				'src': url,
				'style': 'width:100%;height:100%;border:none;border-radius:10px;',
				'allowfullscreen': 'true'
			})
		]);
	},

	/* 纯展示页：去掉 LuCI 默认的「保存并应用 / 保存 / 重置」底部按钮 */
	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
