'use strict';
'require view';
'require form';
'require ui';
'require uci as ucix';

/* 默认端口：与 /etc/config/quickfile 的 port 保持一致 */
const QF_PORT = '8080';

/* iframe 地址优先级：
 *   1) uci get quickfile.main.iframe_url（可填 https://qf.example.com/ 或 /qf/）
 *   2) 留空时回退 http://当前hostname:8080/（内网直连）
 */
return view.extend({
	load: function () {
		return ucix.load('quickfile');
	},

	render: function () {
		let url = (ucix.get('quickfile', 'main', 'iframe_url') || '').trim();

		if (url === '')
			url = 'http://' + window.location.hostname + ':' + QF_PORT + '/';
		else if (url.charAt(url.length - 1) !== '/')
			url += '/';

		const m = new form.Map('system', '');
		const s = m.section(form.NamedSection, 'iframe_section', 'settings');
		s.anonymous = true;

		s.render = function () {
			const iframeContainer = E('div', {
				'class': 'iframe-container',
				'style': `
					display: flex;
					flex-direction: column;
					width: 100%;
					max-width: 1600px;
					height: calc(100vh - 180px);
					min-height: 800px;
					overflow: hidden;
					border-radius: 10px;
				`
			}, [
				E('iframe', {
					'src': url,
					'style': `
						width: 100%;
						height: 100%;
						border: none;
						border-radius: 10px;
					`
				})
			]);

			return iframeContainer;
		};

		return m.render();
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
