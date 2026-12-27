'use strict';
'require view';
'require fs';
'require uci';
'require ui';

/* 默认端口：与 /etc/config/quickfile 的 port 保持一致 */
const QF_PORT = '8080';

return view.extend({
	load: function () {
		return uci.load('quickfile');
	},

	getOption: function (name, fallback) {
		const v = uci.get('quickfile', 'main', name);
		return (v == null || v === '') ? fallback : v;
	},

	iframeURL: function () {
		let url = (uci.get('quickfile', 'main', 'iframe_url') || '').trim();
		const port = this.getOption('port', QF_PORT).trim();

		if (url === '')
			url = 'http://' + window.location.hostname + ':' + port + '/';
		else if (url.charAt(url.length - 1) !== '/')
			url += '/';

		return url;
	},

	render: function () {
		const url = this.iframeURL();

		return E('div', {}, [
			E('div', {
				'style': 'display:flex;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap;'
			}, [
				E('button', {
					'class': 'btn cbi-button cbi-button-action',
					'style': 'min-width:72px;',
					'click': ui.createHandlerFn(this, 'openSettings')
				}, [ _('设置') ]),
				E('span', { 'style': 'font-size:12px;opacity:.65;word-break:break-all;' }, [
					_('当前地址：'), url
				])
			]),
			E('div', {
				'style': 'width:100%;max-width:1600px;height:calc(100vh - 170px);min-height:600px;overflow:hidden;border-radius:10px;'
			}, [
				E('iframe', {
					'src': url,
					'style': 'width:100%;height:100%;border:none;border-radius:10px;'
				})
			])
		]);
	},

	openSettings: function () {
		const self = this;

		const field = function (id, title, value, opts) {
			opts = opts || {};

			return E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title', 'for': 'qf-' + id }, [ title ]),
				E('div', { 'class': 'cbi-value-field' }, [
					E('input', {
						'id': 'qf-' + id,
						'type': opts.password ? 'password' : 'text',
						'class': 'cbi-input-text',
						'value': opts.password ? '' : (value || ''),
						'placeholder': opts.placeholder || ''
					}),
					opts.descr ? E('div', { 'class': 'cbi-value-description' }, [ opts.descr ]) : ''
				])
			]);
		};

		ui.showModal(_('Quick 文件管理 · 设置'), [
			field('port', _('监听端口'), this.getOption('port', QF_PORT), { placeholder: '8080' }),
			field('dir', _('根目录'), this.getOption('dir', '/'), { placeholder: '/' }),
			field('user', _('登录用户名'), this.getOption('user', 'root'), { placeholder: 'root' }),
			field('pass', _('登录密码'), '', { password: true, placeholder: _('留空表示不修改') }),
			field('iframe_url', _('菜单 iframe 地址'), this.getOption('iframe_url', ''), {
				placeholder: 'https://qf.example.com/',
				descr: _('留空 = http://当前主机:端口/。反代场景填子域名地址，必须 https 且证书覆盖该域名。')
			}),
			E('div', { 'class': 'right' }, [
				E('button', {
					'class': 'btn cbi-button cbi-button-save',
					'click': ui.createHandlerFn(self, 'handleSaveSettings')
				}, [ _('保存并应用') ]),
				' ',
				E('button', {
					'class': 'btn',
					'click': ui.hideModal
				}, [ _('取消') ])
			])
		]);
	},

	handleSaveSettings: function (ev) {
		if (ev && ev.preventDefault)
			ev.preventDefault();

		const val = function (id) {
			const el = document.getElementById('qf-' + id);
			return el ? String(el.value).trim() : '';
		};

		const port = val('port') || QF_PORT;

		if (!/^[0-9]+$/.test(port) || +port < 1 || +port > 65535) {
			ui.addNotification(null, E('p', {}, [ _('端口不合法，请填 1-65535') ]), 'danger');
			return;
		}

		uci.set('quickfile', 'main', 'port', port);
		uci.set('quickfile', 'main', 'dir', val('dir') || '/');

		const user = val('user');
		if (user !== '')
			uci.set('quickfile', 'main', 'user', user);

		const pass = val('pass');
		if (pass !== '')
			uci.set('quickfile', 'main', 'pass', pass);

		const url = val('iframe_url');
		if (url !== '')
			uci.set('quickfile', 'main', 'iframe_url', url);
		else
			uci.unset('quickfile', 'main', 'iframe_url');

		ui.hideModal();

		return uci.apply().then(function () {
			return fs.exec('/etc/init.d/quickfile', [ 'restart' ]).then(function (res) {
				if (res && res.code === 0)
					return;
				return fs.exec('/etc/init.d/quickfile', [ 'start' ]);
			}).catch(function () {});
		}).then(function () {
			window.location.reload();
		});
	},

	handleReset: null
});
