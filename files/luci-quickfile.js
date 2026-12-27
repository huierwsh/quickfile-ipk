'use strict';
'require form';
'require view';
'require ui';

/* quickfile 独立端口（与 /etc/config/quickfile 的 port 保持一致） */
const QF_PORT = '8080';

return view.extend({
	render: function () {
		const m = new form.Map('system', '');
		const s = m.section(form.NamedSection, 'iframe_section', 'settings');
		s.anonymous = true;

		s.render = function () {
			const url = 'http://' + window.location.hostname + ':' + QF_PORT + '/';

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
