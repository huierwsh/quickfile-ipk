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

	field: function (id, title, value, opts) {
		opts = opts || {};

		return E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title', 'for': 'qf-' + id }, [ title ]),
			E('div', { 'class': 'cbi-value-field' }, [
				E('input', {
					'id': 'qf-' + id,
					'type': opts.password ? 'password' : 'text',
					'class': 'cbi-input-text',
					'style': 'max-width:520px;',
					'value': opts.password ? '' : (value || ''),
					'placeholder': opts.placeholder || ''
				}),
				opts.descr ? E('div', { 'class': 'cbi-value-description' }, [ opts.descr ]) : ''
			])
		]);
	},

	render: function () {
		return E('div', { 'class': 'cbi-map' }, [
			E('h2', {}, [ _('Quick 文件管理 · 设置') ]),
			E('div', { 'class': 'cbi-map-descr' }, [
				_('文件服务独立监听一个端口。通过反代从外网访问时，在“菜单 iframe 地址”里填该端口的公网地址（必须 https，且证书覆盖该域名）。')
			]),
			E('fieldset', { 'class': 'cbi-section' }, [
				this.field('port', _('监听端口'), this.getOption('port', QF_PORT), { placeholder: '8080' }),
				this.field('dir', _('根目录'), this.getOption('dir', '/'), { placeholder: '/' }),
				this.field('user', _('登录用户名'), this.getOption('user', 'root'), { placeholder: 'root' }),
				this.field('pass', _('登录密码'), '', { password: true, placeholder: _('留空表示不修改') }),
				this.field('iframe_url', _('菜单 iframe 地址'), this.getOption('iframe_url', ''), {
					placeholder: 'https://qf.example.com/',
					descr: _('留空 = http://当前主机:端口/。例如填 https://qf.example.com/')
				})
			]),
			E('div', { 'class': 'cbi-page-actions' }, [
				E('button', {
					'class': 'btn cbi-button cbi-button-save',
					'click': ui.createHandlerFn(this, 'handleSaveSettings')
				}, [ _('保存并应用') ])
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

		return uci.apply().then(function () {
			return fs.exec('/etc/init.d/quickfile', [ 'restart' ]).then(function (res) {
				if (res && res.code === 0)
					return;
				return fs.exec('/etc/init.d/quickfile', [ 'start' ]);
			}).catch(function () {});
		}).then(function () {
			ui.addNotification(null, E('p', {}, [ _('已保存，quickfile 已重启。') ]), 'info');
			window.setTimeout(function () {
				window.location.reload();
			}, 800);
		});
	},

	/* 去掉 LuCI 默认底部按钮，只保留页面里自己的「保存并应用」 */
	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
