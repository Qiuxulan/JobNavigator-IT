import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import { postPathGenerate, LearningPath } from '../../services/api'
import { getUserId } from '../../utils/user'
import { getStoredSkills, getSavedPaths, setSavedPaths, savePath } from '../../utils/store'
import { savePathFavorite } from '../../services/me'
import { renderInline } from '../../utils/markdown'
import './index.scss'

function formatTime(iso?: string): string {
  if (!iso) return ''
  const m = iso.match(/(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/)
  if (m) return `${m[1]}-${m[2]} ${m[3]}:${m[4]}`
  return iso.slice(0, 16)
}

export default function PathPage() {
  const [path, setPath] = useState<LearningPath | null>(null)
  const [loading, setLoading] = useState(true)
  const [jobTitle, setJobTitle] = useState('学习路径')
  const [jobId, setJobId] = useState('')
  const [saved, setSaved] = useState(false)
  /** true = 当前展示的是收藏时保存的快照（未重新生成） */
  const [isSnapshot, setIsSnapshot] = useState(false)
  const [savedAt, setSavedAt] = useState('')

  /** 用当前技能/数据重新生成（不改动已保存快照） */
  const regenerate = (jid: string, title: string) => {
    setLoading(true)
    const skills = getStoredSkills()
    postPathGenerate({ user_id: getUserId(), skills, target_role: title }, jid)
      .then((res) => {
        setPath(res.path)
        setIsSnapshot(false)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const params = Taro.getCurrentInstance().router?.params || {}
    const jobId = decodeURIComponent(params.job_id || '')
    const title = decodeURIComponent(params.title || '学习路径')
    setJobId(jobId)
    setJobTitle(title)
    Taro.setNavigationBarTitle({ title })
    if (!jobId) {
      setLoading(false)
      return
    }
    const fromFavorites = params.saved === '1'
    setSaved(fromFavorites || getSavedPaths().some((p) => p.job_id === jobId))
    // 从「学习路径」收藏进入：优先展示保存时的快照，不重新生成
    if (fromFavorites) {
      const snap = getSavedPaths().find((p) => p.job_id === jobId)
      if (snap?.path && (snap.path.steps || []).length) {
        setPath(snap.path as LearningPath)
        setIsSnapshot(true)
        setSavedAt(snap.saved_at || '')
        setLoading(false)
        return
      }
      // 本地快照缺失（缓存被清过）则退回重新生成
    }
    regenerate(jobId, title)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const copyUrl = (url: string) => {
    if (!url) {
      Taro.showToast({ title: '该资源暂无链接', icon: 'none' })
      return
    }
    Taro.setClipboardData({
      data: url,
      success: () => {
        Taro.showToast({ title: '链接已复制，去浏览器打开', icon: 'none', duration: 2500 })
      }
    })
  }

  const saveCurrentPath = () => {
    if (!path || !jobId) return
    if (saved) {
      Taro.showToast({ title: '该路径已保存过', icon: 'none' })
      return
    }
    // 本地存档 + 云端收藏（item_type=path，payload 自动裁剪到 32KB 内）
    savePath(jobId, jobTitle, path)
    savePathFavorite(jobId, jobTitle, path)
    setSaved(true)
    setIsSnapshot(true)
    setSavedAt(new Date().toISOString())
    Taro.showToast({ title: '路径已保存', icon: 'success' })
  }

  /** 用当前重新生成的内容覆盖已保存的快照 */
  const updateSnapshot = () => {
    if (!path || !jobId) return
    try {
      setSavedPaths(getSavedPaths().filter((p) => p.job_id !== jobId))
    } catch (e) {}
    savePath(jobId, jobTitle, path)
    savePathFavorite(jobId, jobTitle, path)
    setSaved(true)
    setIsSnapshot(true)
    setSavedAt(new Date().toISOString())
    Taro.showToast({ title: '已更新保存的快照', icon: 'success' })
  }

  if (loading) {
    return <View className='empty'>加载中…</View>
  }
  if (!path) {
    return <View className='empty'>未能生成学习路径，请返回重试</View>
  }

  return (
    <ScrollView scrollY className='path-page'>
      <View className='container'>
        <View className='path-hero'>
          <Text className='path-hero-label'>学习路径</Text>
          <Text className='path-hero-title'>{jobTitle}</Text>
          <Text className='path-hero-sub'>按步骤补齐技能缺口，点击资源卡片即可复制链接</Text>
        </View>

        {isSnapshot && (
          <View className='path-snap-banner'>
            <Text className='path-snap-text'>
              展示的是保存时的快照{savedAt ? `（${formatTime(savedAt)}）` : ''}，与当前数据可能有差异
            </Text>
            <Text className='path-snap-btn' onClick={() => regenerate(jobId, jobTitle)}>
              按当前数据重新生成
            </Text>
          </View>
        )}
        {!isSnapshot && saved && (
          <View className='path-snap-banner'>
            <Text className='path-snap-text'>已按当前数据重新生成，与已保存快照可能不同</Text>
            <Text className='path-snap-btn' onClick={updateSnapshot}>覆盖更新快照</Text>
          </View>
        )}

        <View className='card'>
          <View className='path-metrics'>
            <View className='path-metric'>
              <Text className='path-metric-value'>{path.total_steps}</Text>
              <Text className='path-metric-label'>学习步骤</Text>
            </View>
            <View className='path-metric'>
              <Text className='path-metric-value'>{path.total_estimated_hours}h</Text>
              <Text className='path-metric-label'>预计总时长</Text>
            </View>
            <View className='path-metric'>
              <Text className='path-metric-value'>{(path.score * 100).toFixed(0)}%</Text>
              <Text className='path-metric-label'>路径得分</Text>
            </View>
          </View>
          <View
            className={`btn-primary path-save-btn ${saved ? 'btn-primary--disabled' : ''}`}
            onClick={saveCurrentPath}
          >
            {saved ? '已保存 ✓' : '保存此路径'}
          </View>
        </View>

        {path.steps.map((step, idx) => (
          <View key={step.step_no} className='path-step'>
            <View className='path-step-rail'>
              <View className='path-step-dot'>
                <Text className='path-step-no'>{step.step_no}</Text>
              </View>
              {idx < path.steps.length - 1 && <View className='path-step-line' />}
            </View>
            <View className='path-step-body card'>
              <Text className='path-step-skill'>{step.skill}</Text>
              <Text className='path-step-reason text-secondary'>{step.reason}</Text>
              {(step.resources || []).map((r) => (
                <View
                  key={r.resource_id || r.url}
                  className='path-resource'
                  onClick={() => copyUrl(r.url)}
                >
                  <View className='path-resource-main'>
                    <View className='path-resource-title-row'>
                      <Text className='path-resource-title'>{renderInline(r.title)}</Text>
                      <Image
                        className='path-resource-link-icon'
                        src={require('../../assets/icons/ic-external-link.png')}
                        mode='aspectFit'
                      />
                    </View>
                    <Text className='path-resource-meta text-secondary'>
                      {r.provider}
                      {r.level ? ` · ${r.level}` : ''}
                      {r.hours_estimate ? ` · 约${r.hours_estimate}h` : ''}
                      {typeof r.quality_score === 'number' ? ` · 质量 ${r.quality_score.toFixed(1)}` : ''}
                    </Text>
                    <View className='path-resource-tags'>
                      <Text className='path-resource-hint'>点击复制链接</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  )
}
