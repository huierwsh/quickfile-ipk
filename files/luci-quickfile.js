'use strict';
'require view';
'require form';
'require fs';
'require uci';
'require ui';

/* 默认端口：与 /etc/config/quickfile 的 port 保持一致 */
const QF_PORT = '8080';

return view.extend({
	load: function () {
		return uci.load('quickfile');
	},

	iframeURL: function () {
		let url = (uci.get('quickfile', 'main', 'iframe_url') || '').trim();
		const port = (uci.get('quickfile', 'main', 'port') || QF_PORT).trim();

		if (url === '')
			url = 'http://' + window.location.hostname + ':' + port + '/';
		else if (url.charAt(url.length - 1) !== '/')
			url += '/';

		return url;
	},

	render: function () {
		const m = new form.Map('quickfile', _('Quick 文件管理'),
			_('文件服务独立监听一个端口。通过反代从外网访问时，请在“菜单 iframe 地址”里填该端口的公网地址（必须是 https，且证书覆盖该域名）。'));

		const s = m.section(form.NamedSection, 'main', 'quickfile', _('服务设置'));
		s.anonymous = true;

		let o = s.option(form.Value, 'port', _('监听端口'));
		o.datatype = 'port';
		o.default = '8080';
		o.rmempty = false;
		o.placeholder = '8080';

		o = s.option(form.Value, 'dir', _('根目录'));
		o.default = '/';
		o.rmempty = false;
		o.placeholder = '/';

		o = s.option(form.Value, 'user', _('登录用户名'));
		o.placeholder = 'root';

		o = s.option(form.Value, 'pass', _('登录密码'));
		o.password = true;
		o.placeholder = _('留空表示不修改');
		o.validate = function () {
			return true;
		};
		o.write = function (sid, val) {
			if (val != null && val !== '')
				uci.set('quickfile', sid, 'pass', val);
		};

		o = s.option(form.Value, 'iframe_url', _('菜单 iframe 地址'));
		o.placeholder = 'https://qf.example.com/';
		o.validate = function () {
			return true;
		};
		o.description = _('留空 = http://当前主机:端口/。反代场景填子域名地址，例如 https://qf.example.com/');

		/* 「保存并应用」：提交 uci → 重启 quickfile → 刷新页面 */
		m.handleSaveApply = function (ev, mode) {
			const saved = (this && typeof this.save === 'function') ? this.save() : Promise.resolve();

			return saved.then(function () {
				return uci.apply();
			}).then(function () {
				return fs.exec('/etc/init.d/quickfile', [ 'restart' ]).then(function (res) {
					if (res && res.code === 0)
						return;
					return fs.exec('/etc/init.d/quickfile', [ 'start' ]);
				}).catch(function () {});
			}).then(function () {
				window.location.reload();
			});
		};

		return m.render().then(L.bind(function (node) {
			const url = this.iframeURL();

			node.appendChild(E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, [ _('预览') ]),
				E('p', { 'class': 'cbi-section-descr' }, [
					_('当前 iframe 地址：'),
					E('code', {}, [ url ])
				]),
				E('div', {
					'style': 'width:100%;max-width:1600px;height:calc(100vh - 260px);min-height:600px;overflow:hidden;border-radius:10px;'
				}, [
					E('iframe', {
						'src': url,
						'style': 'width:100%;height:100%;border:none;border-radius:10px;'
					})
				])
			]));

			return node;
		}, this));
	},

	handleReset: null
});
