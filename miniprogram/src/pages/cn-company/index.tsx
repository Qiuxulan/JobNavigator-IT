import { useEffect, useMemo, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { getMarketCompany, CnCompanyDetail, pct } from '../../services/market'
import './index.scss'

const fmtSigned = (n?: number | null) => (n == null ? '—' : `${n >= 0 ? '+' : ''}${n}`)

export default function CnCompanyPage() {
  const [detail, setDetail] = useState<CnCompanyDetail | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const params = Taro.getCurrentInstance().router?.params || {}
    const source = params.source || ''
    if (!source) {
      setFailed(true)
      return
    }
    getMarketCompany(source)
      .then((res) => {
        setDetail(res)
        Taro.setNavigationBarTitle({ title: res.company.company || '公司详情' })
      })
      .catch(() => setFailed(true))
  }, [])

  const trend = useMemo(() => (detail?.company.daily || []).slice(-14), [detail])
  const trendMax = useMemo(() => Math.max(...trend.map((d) => d.open_roles || 0), 1), [trend])

  const copyJobUrl = (url: string, title: string) => {
    if (!url) {
      Taro.showToast({ title: '该岗位暂无投递链接', icon: 'none' })
      return
    }
    Taro.setClipboardData({
      data: url,
      success: () =>
        Taro.showToast({ title: `投递链接已复制，去浏览器打开`, icon: 'none', duration: 2500 })
    })
    // 记录浏览历史（云端尽力同步，失败静默）
    import('../../services/me').then((m) => m.recordHistory('trend', url, `${title}`)).catch(() => {})
  }

  const goRole = (roleId?: string) => {
    if (!roleId) return
    Taro.navigateTo({ url: `/pages/role/index?id=${encodeURIComponent(roleId)}` })
  }

  if (failed) {
    return (
      <View className='container cnc-page'>
        <View className='empty'>公司数据加载失败，请返回重试</View>
      </View>
    )
  }
  if (!detail) {
    return (
      <View className='container cnc-page'>
        <View className='empty'>加载中…</View>
      </View>
    )
  }

  const c = detail.company

  return (
    <View className='container cnc-page'>
      {/* 头部 */}
      <View className='page-hero'>
        <Text className='page-hero-title'>{c.company}</Text>
        <Text className='page-hero-sub'>
          {c.company_en || ''} · 官网在招每日跟踪 · 截至 {detail.as_of}
        </Text>
      </View>

      {/* KPI */}
      <View className='cnc-kpis'>
        <View className='cnc-kpi'>
          <Text className='cnc-kpi-v'>{c.open_roles}</Text>
          <Text className='cnc-kpi-l'>在招 IT 岗</Text>
        </View>
        <View className='cnc-kpi'>
          <Text className='cnc-kpi-v'>{c.new_7d ?? '—'}</Text>
          <Text className='cnc-kpi-l'>近 7 日新增</Text>
        </View>
        <View className='cnc-kpi'>
          <Text className='cnc-kpi-v'>{fmtSigned(c.momentum_7d)}</Text>
          <Text className='cnc-kpi-l'>7 日净变化</Text>
        </View>
        <View className='cnc-kpi'>
          <Text className='cnc-kpi-v'>{detail.days_observed}</Text>
          <Text className='cnc-kpi-l'>连续观测(天)</Text>
        </View>
      </View>

      {/* 在招趋势 */}
      {trend.length > 1 && (
        <View className='card'>
          <Text className='card-title'>近 14 天在招趋势</Text>
          <View className='cnc-bars'>
            {trend.map((d) => (
              <View className='cnc-bar-col' key={d.date}>
                <View className='cnc-bar-track'>
                  <View
                    className='cnc-bar'
                    style={{ height: `${Math.max(8, Math.round((d.open_roles / trendMax) * 100))}%` }}
                  />
                </View>
                <Text className='cnc-bar-day'>{d.date.slice(8)}</Text>
              </View>
            ))}
          </View>
          <Text className='cnc-note'>柱高 = 当天官网在招 IT 岗位数</Text>
        </View>
      )}

      {/* 热门岗位方向 */}
      {!!c.top_roles?.length && (
        <View className='card'>
          <Text className='card-title'>热门招聘方向</Text>
          {c.top_roles.map((r, i) => {
            const max = c.top_roles[0]?.count || 1
            return (
              <View className='cnc-role' key={r.role_id || i} onClick={() => goRole(r.role_id)}>
                <View className={`cnc-role-rank cnc-role-rank--${Math.min(i + 1, 4)}`}>
                  <Text>{i + 1}</Text>
                </View>
                <View className='cnc-role-info'>
                  <Text className='cnc-role-name'>{r.role_zh}</Text>
                  <View className='cnc-role-track'>
                    <View className='cnc-role-fill' style={{ width: `${Math.max(6, Math.round((r.count / max) * 100))}%` }} />
                  </View>
                </View>
                <View className='cnc-role-right'>
                  <Text className='cnc-role-count'>{r.count}</Text>
                  <Text className='cnc-role-unit'>在招 ›</Text>
                </View>
              </View>
            )
          })}
          <Text className='cnc-note'>点击查看该岗位的整体画像</Text>
        </View>
      )}

      {/* 城市分布 */}
      {!!c.top_cities?.length && (
        <View className='card'>
          <Text className='card-title'>工作城市分布</Text>
          <View className='cnc-cities'>
            {c.top_cities.map((ct) => (
              <View className='cnc-city' key={ct.name}>
                <Text className='cnc-city-name'>{ct.name}</Text>
                <Text className='cnc-city-share'>{pct(ct.share)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* 近期在招岗位 */}
      <View className='card'>
        <Text className='card-title'>近期在招岗位</Text>
        {!c.recent_jobs?.length && <View className='empty'>暂无岗位明细</View>}
        {(c.recent_jobs || []).map((j, i) => (
          <View className='cnc-job' key={`${j.url}-${i}`} onClick={() => copyJobUrl(j.url, j.title)}>
            <View className='cnc-job-info'>
              <Text className='cnc-job-title'>{j.title}</Text>
              <Text className='cnc-job-meta text-secondary'>
                {j.role_zh ? `${j.role_zh} · ` : ''}
                {j.city || '城市未注明'}
                {j.posted_at ? ` · ${j.posted_at.slice(5)} 发布` : ''}
              </Text>
            </View>
            <Text className='cnc-job-link'>复制链接</Text>
          </View>
        ))}
        <Text className='cnc-note'>
          小程序内无法直接打开官网链接，点击岗位复制投递链接后去浏览器打开
        </Text>
      </View>
    </View>
  )
}
