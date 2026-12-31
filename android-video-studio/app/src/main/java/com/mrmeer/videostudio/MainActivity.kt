package com.mrmeer.videostudio

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.result.PickVisualMediaRequest
import androidx.core.content.FileProvider
import androidx.core.content.ContextCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.mrmeer.videostudio.model.*
import com.mrmeer.videostudio.ui.StudioViewModel
import coil.compose.AsyncImage
import java.io.File

private val BgObsidian = Color(0xFF1C1B19)
private val SurfaceSlate = Color(0xFF282723)
private val BorderSlate = Color(0xFF45413A)
private val AccentAmber = Color(0xFFE5A183)
private val AccentCyan = Color(0xFFD6C6B3)
private val TextPrimary = Color(0xFFF2EFE9)
private val TextMuted = Color(0xFFB7B0A6)
private const val GOOGLE_FLOW_URL = "https://labs.google/fx/tools/flow"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = AccentAmber,
                    secondary = AccentCyan,
                    background = BgObsidian,
                    surface = SurfaceSlate,
                    onBackground = TextPrimary,
                    onSurface = TextPrimary
                )
            ) {
                TopicVideoStudioRoot()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TopicVideoStudioRoot(vm: StudioViewModel = viewModel()) {
    var selectedTab by remember { mutableIntStateOf(0) }
    val project by vm.project.collectAsState()
    val settings by vm.settings.collectAsState()
    val progress by vm.progress.collectAsState()
    val banner by vm.statusBanner.collectAsState()
    val agentMessages by vm.agentMessages.collectAsState()

    Scaffold(
        containerColor = BgObsidian,
        topBar = {
            TopAppBar(
                colors = TopAppBarDefaults.topAppBarColors(containerColor = SurfaceSlate),
                title = {
                    Column {
                        Text(
                            "Meer",
                            fontSize = 19.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = TextPrimary,
                            letterSpacing = 0.1.sp
                        )
                        Text(
                            "Personal video agent · ${project.aspectRatio.label}",
                            fontSize = 11.sp,
                            color = TextMuted
                        )
                    }
                },
                actions = {
                    IconButton(onClick = { vm.resetProject() }) {
                        Icon(Icons.Default.Add, contentDescription = "New task", tint = TextMuted)
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar(containerColor = SurfaceSlate) {
                NavigationBarItem(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    icon = { Icon(Icons.Default.AutoAwesome, contentDescription = "Agent") },
                    label = { Text("Agent") }
                )
                NavigationBarItem(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    icon = { Icon(Icons.Default.EditNote, contentDescription = "Script") },
                    label = { Text("Script") }
                )
                NavigationBarItem(
                    selected = selectedTab == 2,
                    onClick = { selectedTab = 2 },
                    icon = { Icon(Icons.Default.MovieCreation, contentDescription = "Preview") },
                    label = { Text("Preview") }
                )
                NavigationBarItem(
                    selected = selectedTab == 3,
                    onClick = { selectedTab = 3 },
                    icon = { Icon(Icons.Default.Settings, contentDescription = "Settings") },
                    label = { Text("Settings") }
                )
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            if (banner != null) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF1E293B))
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        banner ?: "",
                        color = AccentAmber,
                        fontSize = 12.sp,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(onClick = { vm.dismissBanner() }, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Default.Close, contentDescription = "Dismiss", tint = TextMuted)
                    }
                }
            }

            if (project.rateLimitNotice != null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF422006))
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    Text(
                        project.rateLimitNotice ?: "",
                        color = Color(0xFFFDE68A),
                        fontSize = 11.sp
                    )
                }
            }

            if (progress.isRunning || progress.error != null) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SurfaceSlate)
                        .padding(12.dp)
                ) {
                    Text(
                        if (progress.error != null) "Paused: ${progress.error}" else "${progress.stageLabel} (${progress.percent}%)",
                        color = if (progress.error != null) Color(0xFFFCA5A5) else AccentCyan,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                    if (progress.isRunning) {
                        Spacer(Modifier.height(6.dp))
                        LinearProgressIndicator(
                            progress = { progress.percent / 100f },
                            modifier = Modifier.fillMaxWidth(),
                            color = AccentAmber
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(progress.detail, color = TextMuted, fontSize = 11.sp)
                    } else if (progress.canResume) {
                        Spacer(Modifier.height(6.dp))
                        Button(onClick = {
                            when {
                                progress.stageLabel.startsWith("Script") -> vm.generateScriptFromTopic()
                                progress.stageLabel.startsWith("Render") -> vm.renderFinal1080pMp4()
                                else -> vm.prepareAssets(resumeOnlyMissing = true)
                            }
                        }) {
                            Text(
                                when {
                                    progress.stageLabel.startsWith("Script") -> "Retry Script"
                                    progress.stageLabel.startsWith("Render") -> "Retry Export"
                                    else -> "Resume Where Stopped"
                                }
                            )
                        }
                    }
                }
            }

            when (selectedTab) {
                0 -> AgentTab(project, agentMessages, vm)
                1 -> ScriptTab(
                    project,
                    vm,
                    hasGeminiKey = settings.geminiApiKey.isNotBlank(),
                    onGoPreview = { selectedTab = 2 },
                    onGoAgent = { selectedTab = 0 }
                )
                2 -> PreviewTab(project, vm)
                3 -> SettingsTab(settings, vm)
            }
        }
    }
}

@Composable
private fun AgentTab(
    project: VideoProject,
    messages: List<AgentMessage>,
    vm: StudioViewModel
) {
    val context = LocalContext.current
    val listState = rememberLazyListState()
    var task by remember { mutableStateOf("") }
    val flowImagePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(
            maxItems = project.scenes.count { it.narrationText.isNotBlank() }.coerceIn(1, 150)
        )
    ) { uris ->
        vm.importFlowImages(uris)
    }
    val submit = {
        val request = task.trim()
        if (request.isNotBlank()) {
            vm.prepareFlowTask(request)
            task = ""
        }
    }

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.lastIndex)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 4.dp),
            verticalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            Text(
                if (messages.size <= 1) "What can I make for you?"
                else "Your video task",
                color = TextPrimary,
                fontSize = 25.sp,
                fontWeight = FontWeight.Medium
            )
            Text(
                "Prepare your storyboard, use your signed-in Chrome session for Google Flow, then import its images for voiceover and local rendering.",
                color = TextMuted,
                fontSize = 13.sp
            )
            Text(
                if (project.scenes.isEmpty()) "No video ready yet"
                else "${project.scenes.size} scenes · ${project.title}",
                color = AccentAmber,
                fontSize = 12.sp
            )
        }

        LazyColumn(
            modifier = Modifier.weight(1f),
            state = listState,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(messages, key = { it.id }) { message ->
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = if (message.isUser) Alignment.End else Alignment.Start
                ) {
                    Surface(
                        color = if (message.isUser) Color(0xFF3A302A) else Color.Transparent,
                        shape = RoundedCornerShape(18.dp)
                    ) {
                        Text(
                            message.text,
                            color = TextPrimary,
                            fontSize = 14.sp,
                            lineHeight = 20.sp,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp)
                        )
                    }
                    message.sources.forEach { source ->
                        TextButton(
                            onClick = {
                                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(source.url))
                                try {
                                    context.startActivity(intent)
                                } catch (_: ActivityNotFoundException) {
                                    Toast.makeText(context, "No browser app found to open this source.", Toast.LENGTH_SHORT).show()
                                }
                            }
                        ) {
                            Text("Open source: ${source.title}", color = AccentCyan, fontSize = 11.sp)
                        }
                    }
                }
            }
        }

        Surface(
            color = SurfaceSlate,
            shape = RoundedCornerShape(22.dp),
            border = androidx.compose.foundation.BorderStroke(1.dp, BorderSlate)
        ) {
            Column(Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = task,
                    onValueChange = { task = it },
                    modifier = Modifier.fillMaxWidth(),
                    placeholder = { Text("Describe the video or paste a script…", color = TextMuted) },
                    minLines = 1,
                    maxLines = 3,
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Color.Transparent,
                        unfocusedBorderColor = Color.Transparent,
                        focusedContainerColor = SurfaceSlate,
                        unfocusedContainerColor = SurfaceSlate,
                        focusedTextColor = TextPrimary,
                        unfocusedTextColor = TextPrimary,
                        cursorColor = AccentAmber
                    )
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("No password/API key shared with this app", color = TextMuted, fontSize = 10.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { openFlowInChrome(context, project) },
                            enabled = project.scenes.any { it.narrationText.isNotBlank() },
                            shape = RoundedCornerShape(18.dp)
                        ) {
                            Text("Open Flow", color = TextPrimary)
                        }
                        FilledIconButton(
                            onClick = submit,
                            enabled = task.isNotBlank(),
                            colors = IconButtonDefaults.filledIconButtonColors(
                                containerColor = AccentAmber,
                                contentColor = Color(0xFF211C19)
                            )
                        ) {
                            Icon(Icons.Default.ArrowUpward, contentDescription = "Prepare storyboard")
                        }
                    }
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                onClick = {
                    flowImagePicker.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                },
                enabled = project.scenes.any { it.narrationText.isNotBlank() },
                modifier = Modifier.weight(1f)
            ) {
                Text("Import Flow images")
            }
            Button(
                onClick = { vm.finishFlowVideo() },
                enabled = project.scenes.isNotEmpty(),
                modifier = Modifier.weight(1f),
                colors = ButtonDefaults.buttonColors(
                    containerColor = AccentAmber,
                    contentColor = Color(0xFF211C19)
                )
            ) {
                Text("Voice + render")
            }
        }
        TextButton(
            onClick = { if (task.isNotBlank()) vm.submitAgentTask(task) },
            enabled = task.isNotBlank(),
            modifier = Modifier.align(Alignment.CenterHorizontally)
        ) {
            Text("Skip Flow · create with public stock", color = TextMuted, fontSize = 11.sp)
        }
    }
}

private fun openFlowInChrome(context: Context, project: VideoProject) {
    val flowScenes = project.scenes.filter { it.narrationText.isNotBlank() }
    if (flowScenes.isEmpty()) {
        Toast.makeText(context, "Prepare a storyboard first.", Toast.LENGTH_SHORT).show()
        return
    }
    val prompt = buildString {
        appendLine("Create a consistent visual sequence for a video about ${project.topic}.")
        appendLine("Generate one image for each numbered scene prompt. Keep the same visual style.")
        appendLine("Use ${project.aspectRatio.label} framing and do not add captions or text.")
        flowScenes.forEachIndexed { index, scene ->
            appendLine("${index + 1}. ${scene.visualQuery.ifBlank { scene.captionText }}")
        }
    }
    val clipboard = context.getSystemService(ClipboardManager::class.java)
    if (clipboard == null) {
        Toast.makeText(context, "Could not copy the Flow prompt.", Toast.LENGTH_SHORT).show()
        return
    }
    clipboard.setPrimaryClip(ClipData.newPlainText("Google Flow prompt", prompt))
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(GOOGLE_FLOW_URL))
        .setPackage("com.android.chrome")
    try {
        context.startActivity(intent)
        Toast.makeText(
            context,
            "Prompt copied. Generate and download in Flow, then return to import images.",
            Toast.LENGTH_LONG
        ).show()
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(context, "Chrome is not installed or cannot open Google Flow.", Toast.LENGTH_LONG).show()
    }
}

@Composable
private fun ScriptTab(
    project: VideoProject,
    vm: StudioViewModel,
    hasGeminiKey: Boolean,
    onGoPreview: () -> Unit,
    onGoAgent: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(
                onClick = { vm.loadDemo30sScript() },
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.Bolt, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text("Load 30s Test Script", fontSize = 12.sp)
            }
        }

        OutlinedTextField(
            value = project.topic,
            onValueChange = { vm.updateProjectMeta(topic = it) },
            label = { Text("Video Topic (AI script likhega)") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        if (!hasGeminiKey) {
            Text(
                "Gemini API key Settings mein save nahi hai. Abhi topic par editable offline draft banega; AI-generated script ke liye key save karein.",
                color = TextMuted,
                fontSize = 11.sp
            )
        }

        // Format selector
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            AspectRatioMode.entries.forEach { ratio ->
                FilterChip(
                    selected = project.aspectRatio == ratio,
                    onClick = { vm.updateProjectMeta(aspectRatio = ratio) },
                    label = { Text(ratio.label, fontSize = 11.sp) }
                )
            }
        }

        // Language selector
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            VoiceLanguage.entries.forEach { lang ->
                FilterChip(
                    selected = project.language == lang,
                    onClick = { vm.updateProjectMeta(language = lang) },
                    label = { Text(lang.name, fontSize = 11.sp) }
                )
            }
        }

        // Duration slider: 30s to 20 minutes (1200s)
        Column {
            Text(
                "Target Duration: ${if (project.targetDurationSec >= 60) "${project.targetDurationSec / 60}m ${project.targetDurationSec % 60}s" else "${project.targetDurationSec}s"}",
                color = TextPrimary,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold
            )
            Slider(
                value = project.targetDurationSec.toFloat(),
                onValueChange = { vm.updateProjectMeta(durationSec = it.toInt()) },
                valueRange = 30f..1200f
            )
        }

        OutlinedTextField(
            value = project.fullScript,
            onValueChange = { vm.updateProjectMeta(fullScript = it) },
            label = { Text("Editable Script (Urdu / Hindi / English)") },
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 170.dp),
            maxLines = 12
        )

        Button(
            onClick = { vm.generateScriptFromTopic() },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color.Black)
        ) {
            Icon(Icons.Default.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Write Topic Script / Split Pasted Script", fontWeight = FontWeight.Bold)
        }

        Button(
            onClick = {
                vm.createVideoAutomatically()
                onGoAgent()
            },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = AccentCyan, contentColor = Color.Black)
        ) {
            Icon(Icons.Default.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
            Text("Create Full Video Automatically", fontWeight = FontWeight.Bold)
        }

        if (project.scenes.isNotEmpty()) {
            Button(
                onClick = {
                    vm.prepareAssets(resumeOnlyMissing = true)
                    onGoPreview()
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = AccentCyan, contentColor = Color.Black)
            ) {
                Text("Fetch Free Visuals + Voiceover (${project.scenes.size} scenes)", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun PreviewTab(project: VideoProject, vm: StudioViewModel) {
    var pendingGallerySceneId by remember { mutableStateOf<String?>(null) }
    var showDeleteExportDialog by remember { mutableStateOf(false) }
    val context = LocalContext.current
    val legacyStoragePermission = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            vm.renderFinal1080pMp4()
        } else {
            Toast.makeText(context, "Storage permission is needed to save videos on Android 9 and older.", Toast.LENGTH_LONG).show()
        }
    }
    val downloadLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("video/mp4")
    ) { uri ->
        if (uri != null) vm.copyExportTo(uri)
    }
    val galleryPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        val sceneId = pendingGallerySceneId
        if (uri != null && sceneId != null) {
            val isVid = uri.toString().contains("video", ignoreCase = true)
            vm.replaceSceneFromGallery(sceneId, uri, isVid)
        }
        pendingGallerySceneId = null
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        if (project.scenes.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(
                    "No scenes yet. Script tab me 'Load 30s Test Script' ya topic enter karein.",
                    color = TextMuted,
                    fontSize = 13.sp
                )
            }
            return
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(
                onClick = { vm.prepareAssets(resumeOnlyMissing = true) },
                modifier = Modifier.weight(1f)
            ) {
                Text("Resume Missing", fontSize = 12.sp)
            }
            Button(
                onClick = {
                    if (
                        Build.VERSION.SDK_INT <= Build.VERSION_CODES.P &&
                        ContextCompat.checkSelfPermission(
                            context,
                            Manifest.permission.WRITE_EXTERNAL_STORAGE
                        ) != PackageManager.PERMISSION_GRANTED
                    ) {
                        legacyStoragePermission.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                    } else {
                        vm.renderFinal1080pMp4()
                    }
                },
                modifier = Modifier.weight(1.3f),
                colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color.Black)
            ) {
                Icon(Icons.Default.FileDownload, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text("Export 1080p MP4", fontWeight = FontWeight.Bold, fontSize = 12.sp)
            }
        }

        if (project.galleryUri != null || project.outputVideoPath != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xFF064E3B))
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    "VIDEO READY",
                    color = Color(0xFFD1FAE5),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    "${project.title} · Saved in Movies/TopicVideoStudio",
                    color = Color(0xFFD1FAE5),
                    fontSize = 11.sp
                )
                val thumbnail = project.outputThumbnailPath?.let(::File)?.takeIf { it.isFile }
                if (thumbnail != null) {
                    AsyncImage(
                        model = thumbnail,
                        contentDescription = "Rendered video thumbnail",
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(150.dp)
                            .clip(RoundedCornerShape(8.dp))
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    OutlinedButton(
                        onClick = { openExportVideo(context, project) },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("View", fontSize = 11.sp)
                    }
                    OutlinedButton(
                        onClick = {
                            val name = project.title
                                .replace(Regex("[^a-zA-Z0-9_-]"), "_")
                                .take(36)
                                .ifBlank { "video" }
                            downloadLauncher.launch("$name.mp4")
                        },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.FileDownload, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Download", fontSize = 11.sp)
                    }
                    OutlinedButton(
                        onClick = { showDeleteExportDialog = true },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Default.Delete, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Delete", fontSize = 11.sp)
                    }
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(project.scenes, key = { it.id }) { scene ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(SurfaceSlate)
                        .border(1.dp, BorderSlate, RoundedCornerShape(12.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            if (scene.isHook) "SCENE ${scene.index + 1} · HOOK" else "SCENE ${scene.index + 1}",
                            color = if (scene.isHook) AccentAmber else AccentCyan,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp
                        )
                        Text(
                            "${scene.visualSource.label} · ${"%.1f".format(scene.durationSec)}s",
                            color = TextMuted,
                            fontSize = 10.sp
                        )
                    }
                    Text(scene.narrationText, color = TextPrimary, fontSize = 12.sp)
                    if (!scene.voiceUsed.isNullOrBlank()) {
                        Text("Voice: ${scene.voiceUsed}", color = Color(0xFF6EE7B7), fontSize = 10.sp)
                    }
                    if (!scene.errorNote.isNullOrBlank()) {
                        Text(scene.errorNote ?: "", color = Color(0xFFFCA5A5), fontSize = 10.sp)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { vm.researchSceneVisual(scene.id) }) {
                            Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Swap Clip", fontSize = 11.sp)
                        }
                        OutlinedButton(onClick = {
                            pendingGallerySceneId = scene.id
                            galleryPicker.launch("*/*")
                        }) {
                            Icon(Icons.Default.PhotoLibrary, contentDescription = null, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("My File", fontSize = 11.sp)
                        }
                    }

                }
            }
        }
    }

    if (showDeleteExportDialog) {
        AlertDialog(
            onDismissRequest = { showDeleteExportDialog = false },
            title = { Text("Delete exported video?") },
            text = { Text("This removes the rendered video from the app and its Gallery entry.") },
            confirmButton = {
                TextButton(onClick = {
                    showDeleteExportDialog = false
                    vm.deleteExport()
                }) {
                    Text("Delete", color = Color(0xFFFCA5A5))
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteExportDialog = false }) {
                    Text("Cancel")
                }
            }
        )
    }
}

private fun openExportVideo(context: android.content.Context, project: VideoProject) {
    val videoUri = project.galleryUri
        ?.let { runCatching { Uri.parse(it) }.getOrNull() }
        ?: project.outputVideoPath
            ?.let(::File)
            ?.takeIf { it.isFile }
            ?.let {
                runCatching {
                    FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", it)
                }.getOrNull()
            }
    if (videoUri == null) {
        Toast.makeText(context, "Exported video file was not found.", Toast.LENGTH_LONG).show()
        return
    }
    try {
        context.startActivity(
            Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(videoUri, "video/mp4")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        )
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(context, "No video player is installed.", Toast.LENGTH_LONG).show()
    } catch (_: SecurityException) {
        Toast.makeText(context, "Could not open this video. Try downloading a copy.", Toast.LENGTH_LONG).show()
    }
}

@Composable
private fun SettingsTab(settings: ApiSettings, vm: StudioViewModel) {
    var draft by remember(settings) { mutableStateOf(settings) }
    var showGemini by remember { mutableStateOf(false) }
    var showPexels by remember { mutableStateOf(false) }
    var showPixabay by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            "Encrypted API Keys (APK me kabhi save nahi hotin — sirf is phone par encrypted rehti hain)",
            color = AccentAmber,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold
        )

        SecretKeyField(
            value = draft.geminiApiKey,
            onValueChange = { draft = draft.copy(geminiApiKey = it) },
            label = "Gemini API Key (Free Tier — Script & Voiceover)",
            visible = showGemini,
            onToggle = { showGemini = !showGemini }
        )

        SecretKeyField(
            value = draft.pexelsApiKey,
            onValueChange = { draft = draft.copy(pexelsApiKey = it) },
            label = "Pexels Free API Key (Stock Video & Images)",
            visible = showPexels,
            onToggle = { showPexels = !showPexels }
        )

        SecretKeyField(
            value = draft.pixabayApiKey,
            onValueChange = { draft = draft.copy(pixabayApiKey = it) },
            label = "Pixabay Free API Key (Stock Video & Images)",
            visible = showPixabay,
            onToggle = { showPixabay = !showPixabay }
        )

        Text("Voiceover Mode", color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        VoiceEnginePreference.entries.forEach { mode ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                RadioButton(
                    selected = draft.voiceEngine == mode,
                    onClick = { draft = draft.copy(voiceEngine = mode) }
                )
                Text(mode.label, color = TextPrimary, fontSize = 12.sp)
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Checkbox(
                checked = draft.enableFreeAiImages,
                onCheckedChange = { draft = draft.copy(enableFreeAiImages = it) }
            )
            Text("Enable optional free AI image fallback (Pollinations)", color = TextPrimary, fontSize = 12.sp)
        }

        Text("Background Music Level: ${(draft.musicVolume * 100).toInt()}%", color = TextPrimary, fontSize = 12.sp)
        Slider(
            value = draft.musicVolume,
            onValueChange = { draft = draft.copy(musicVolume = it) },
            valueRange = 0f..0.8f
        )

        Text("Caption Size: ${(draft.captionFontScale * 100).toInt()}%", color = TextPrimary, fontSize = 12.sp)
        Slider(
            value = draft.captionFontScale,
            onValueChange = { draft = draft.copy(captionFontScale = it) },
            valueRange = 0.7f..1.4f
        )

        Text("Color Grading Preset", color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            ColorGradePreset.entries.forEach { preset ->
                FilterChip(
                    selected = draft.colorGrade == preset,
                    onClick = { draft = draft.copy(colorGrade = preset) },
                    label = { Text(preset.label.split(" ").first(), fontSize = 10.sp) }
                )
            }
        }

        Button(
            onClick = { vm.updateSettings(draft) },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = AccentAmber, contentColor = Color.Black)
        ) {
            Text("Save Encrypted Settings", fontWeight = FontWeight.Bold)
        }

        OutlinedButton(
            onClick = { vm.clearSavedApiKeys() },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Clear All Stored API Keys", color = Color(0xFFFCA5A5))
        }
    }
}

@Composable
private fun SecretKeyField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    visible: Boolean,
    onToggle: () -> Unit
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label, fontSize = 11.sp) },
        visualTransformation = if (visible) VisualTransformation.None else PasswordVisualTransformation(),
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
        trailingIcon = {
            IconButton(onClick = onToggle) {
                Icon(
                    if (visible) Icons.Default.VisibilityOff else Icons.Default.Visibility,
                    contentDescription = "Toggle key visibility"
                )
            }
        }
    )
}
